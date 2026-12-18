import { randomUUID } from 'node:crypto'
import { CatalogError } from './packages-model.mjs'
import { contentType, readBytes } from './catalog-http.mjs'

const maxBytes = 4 * 1024 * 1024
const typeMessage = 'Use a still JPG, PNG or WebP image.'
const imageKeys = id => [id + '.webp', id + '-card.webp']
const gracePeriod = 7 * 24 * 60 * 60 * 1000

export async function netlifyImages(scope) {
  const { getStore } = await import('@netlify/blobs')
  return getStore({ name: 'portfolio-' + scope, consistency: 'strong' })
}

// Check the declared and actual image type before handing any bytes to the decoder.
function isSupported(bytes, type) {
  if (type === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  if (type === 'image/png') return bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a'
  return type === 'image/webp' && bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP'
}

async function variants(request) {
  const bytes = await readBytes(request, maxBytes, 'Upload one image of up to 4 MB.')
  const type = contentType(request)
  if (!isSupported(bytes, type)) throw new CatalogError(415, 'invalid_image', typeMessage)
  const { default: sharp } = await import('sharp')
  try {
    const image = sharp(bytes, { limitInputPixels: 40_000_000, failOn: 'error' })
    const { pages, format } = await image.metadata()
    if (pages > 1 || 'image/' + format !== type) throw new CatalogError(415, 'invalid_image', typeMessage)

    // Strip metadata, apply EXIF orientation and preserve aspect ratios for CSS cover positioning.
    const resize = (width, height, quality) => image.clone().rotate()
      .resize({ width, height, fit: 'inside', withoutEnlargement: true })
      .webp({ quality }).toBuffer()
    const gallery = await resize(2400, 15000, 88)
    const card = await resize(880, 6000, 82)
    if (gallery.length > maxBytes || card.length > maxBytes) {
      throw new CatalogError(413, 'too_large', 'This image is too detailed to optimize. Try a smaller version.')
    }
    return [gallery, card]
  } catch (error) {
    if (error instanceof CatalogError) throw error
    throw new CatalogError(422, 'invalid_image', 'Check that this image opens correctly and is under 40 megapixels.')
  }
}

export async function uploadImage(request, store) {
  const files = await variants(request)
  const id = Date.now() + '-' + randomUUID()
  const keys = imageKeys(id)
  const results = await Promise.allSettled(keys.map((key, index) => {
    const file = files[index]
    return store.set(key, file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength))
  }))
  const failure = results.find(result => result.status === 'rejected')
  if (failure) {
    await Promise.allSettled(keys.map(key => store.delete(key)))
    throw failure.reason
  }
  return id
}

export async function readImage(store, id, card) {
  const key = imageKeys(id)[card ? 1 : 0]
  const bytes = await store.get(key, { type: 'arrayBuffer' })
  if (!bytes) throw new CatalogError(404, 'not_found', 'Image not found.')
  return new Response(bytes, { headers: {
    'Cache-Control': 'no-store', 'Content-Type': 'image/webp', 'X-Content-Type-Options': 'nosniff',
  } })
}

export async function verifyImages(store, images) {
  if (images.some(image => !/^\d{13}-[a-f0-9-]{36}$/.test(image.id))) {
    throw new CatalogError(422, 'invalid_image', 'Choose files uploaded to this portfolio.')
  }
  const keys = images.flatMap(image => imageKeys(image.id))
  const found = await Promise.all(keys.map(key => store.getMetadata(key)))
  if (found.some(item => !item)) {
    throw new CatalogError(422, 'missing_image', 'An image is unavailable. Re-upload it or remove it before saving.')
  }
}

export async function removeUnusedImages(collection, store, ids) {
  await Promise.all(ids.map(async id => {
    // Include every archive, draft and published snapshot, even when the original project is gone.
    const inUse = await collection.findOne({
      $or: [{ 'draft.images.id': id }, { 'published.images.id': id }],
    }, { projection: { _id: 1 } })
    if (!inUse) await Promise.all(imageKeys(id).map(key => store.delete(key)))
  }))
}

// A file can be uploaded and never saved. On a later upload, reap at most ten
// old orphans. Check each candidate again just before deleting the two sizes.
export async function cleanAbandonedUploads(collection, store, now = Date.now()) {
  const { blobs } = await store.list()
  const expired = new Set()
  for (const { key } of blobs) {
    const match = /^(\d{13})-([a-f0-9-]{36})(?:-card)?\.webp$/.exec(key)
    if (match && Number(match[1]) < now - gracePeriod) expired.add(match[1] + '-' + match[2])
  }
  if (!expired.size) return
  const records = await collection.find({}, { projection: { 'draft.images.id': 1, 'published.images.id': 1 } }).toArray()
  for (const { draft, published } of records) {
    for (const image of draft.images) expired.delete(image.id)
    for (const image of published?.images || []) expired.delete(image.id)
  }
  await removeUnusedImages(collection, store, [...expired].slice(0, 10))
}
