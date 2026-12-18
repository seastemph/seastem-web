import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtempDisposable } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { setEnvironmentContext } from '@netlify/blobs'
import { BlobsServer } from '@netlify/blobs/server'
import sharp from 'sharp'
import { createAdminAuth, adminEmail } from '../server/admin-auth.mjs'
import { createPackageApi } from '../server/packages-api.mjs'
import { localPortfolioImages } from '../server/packages-local.mjs'
import { cleanAbandonedUploads } from '../server/portfolio-images.mjs'

const origin = 'https://example.test'
const admin = '/api/admin/portfolio'
const gallery = '/api/portfolio'
const upload = admin + '-images'
const publicImage = gallery + '-images/'
const signedIn = { requireEditor: async () => ({ email: adminEmail }) }
const sample = { name: 'Test project', summary: 'A test project.', services: ['business-website', 'seo'] }

function call(path, method = 'GET', body, headers = {}) {
  const raw = Buffer.isBuffer(body)
  return new Request(origin + path, {
    method, headers: { Origin: origin, 'Content-Type': raw ? 'image/png' : 'application/json', ...headers },
    body: raw ? body : JSON.stringify(body),
  })
}

// In-memory substitute for the Mongo operations used by the real store, including CAS writes.
function testCollection() {
  const records = []
  function matches(doc, filter) {
    return Object.entries(filter).every(([key, value]) => {
      if (key === '$or') return value.some(condition => matches(doc, condition))
      if (key.endsWith('.images.id')) return doc[key.split('.')[0]]?.images.some(image => image.id === value)
      if (key === 'published') return value.$type === 'object' && doc.published
      return doc[key] === value
    })
  }
  return {
    records,
    async createIndexes(indexes) {
      assert.ok(indexes.some(index => index.key.slug === 1 && index.unique))
    },
    async insertOne(doc) {
      if (records.some(item => item.slug === doc.slug)) throw Object.assign(new Error(), { code: 11000 })
      records.push(structuredClone(doc))
    },
    find(filter, options) {
      if (filter.published) {
        assert.equal(options.projection['published.name'], 1)
        assert.deepEqual(options.sort, { 'published.featured': -1, 'published.order': 1, publishedAt: -1, _id: 1 })
      }
      return { toArray: async () => structuredClone(records.filter(item => matches(item, filter))) }
    },
    async findOne(filter) {
      return structuredClone(records.find(item => matches(item, filter)))
    },
    async findOneAndUpdate(filter, update, options) {
      assert.equal(options.returnDocument, 'after')
      const record = records.find(item => matches(item, filter))
      if (!record) return null
      Object.assign(record, structuredClone(update.$set))
      record.revision += update.$inc.revision
      return structuredClone(record)
    },
    async deleteOne(filter) {
      const index = records.findIndex(doc => matches(doc, filter))
      if (index < 0) return { deletedCount: 0 }
      records.splice(index, 1)
      return { deletedCount: 1 }
    },
  }
}

function fixture({ auth = signedIn, netlify, localPreview } = {}) {
  const collections = new Map()
  const files = new Map()
  const imageStore = {
    set: (id, data) => files.set(id, data),
    get: id => files.get(id),
    getMetadata: id => files.has(id),
    delete: id => files.delete(id),
    list: () => ({ blobs: [...files.keys()].map(key => ({ key })) }),
  }
  const api = createPackageApi({
    env: { MONGODB_DB: 'test' }, auth, localPreview, portfolioImages: netlify ? undefined : imageStore,
    connect: () => ({
      client: { connect: async () => {} },
      db: { collection(name) {
        if (!collections.has(name)) collections.set(name, testCollection())
        return collections.get(name)
      } },
    }),
  })
  const send = (path, method, payload, headers) => api(call(path, method, payload, headers))
  async function result(...args) {
    const response = await send(...args)
    assert.ok(response.ok, response.status + ' ' + args[0])
    return response.json()
  }
  const create = async (draft = sample) => (await result(admin, 'POST', { draft })).project
  const action = async ({ id, revision }, name) => (await result(admin + '/' + id + '/' + name, 'POST', { revision })).project
  const edit = async ({ id, revision }, draft) => (await result(admin + '/' + id, 'PUT', { revision, draft })).project
  const remove = ({ id, revision }) => send(admin + '/' + id, 'DELETE', { revision })
  return { api, files, imageStore, collections, send, result, create, action, edit, remove }
}

test('all admin routes enforce existing session, temporary-password and same-origin checks before storage', async () => {
  const auth = createAdminAuth({ store: {
    initialize: async () => {},
    getSession: () => ({ userId: adminEmail, expiresAt: new Date(Date.now() + 60000), passwordVersion: 1 }),
    getUser: () => ({ _id: adminEmail, email: adminEmail, role: 'admin', active: true, passwordVersion: 1, mustChangePassword: true }),
  } })
  const { send, files, collections } = fixture({ auth })
  const id = randomUUID()
  const base = admin + '/' + id
  const temporary = { Cookie: '__Host-seastem_admin=' + 'a'.repeat(64) }
  for (const [path, method] of [
    [admin, 'GET'], [admin, 'POST'], [base, 'PUT'], [base, 'DELETE'], [upload, 'POST'], [upload + '/' + Date.now() + '-' + id, 'GET'],
    ...['publish', 'unpublish', 'archive', 'restore'].map(action => [base + '/' + action, 'POST']),
  ]) {
    assert.equal((await send(path, method)).status, 401)
    assert.equal((await (await send(path, method, undefined, temporary)).json()).code, 'password_change_required')
    if (method !== 'GET') {
      const denied = await send(path, method, undefined, { ...temporary, Origin: 'https://elsewhere.test' })
      assert.equal((await denied.json()).code, 'invalid_origin')
    }
  }
  assert.equal(files.size, 0)
  assert.equal(collections.size, 0)
})

test('empty public preview, separate deploy contexts, stable slugs and draft-only edits', async () => {
  const local = createPackageApi({ env: {}, localPreview: [] })
  assert.deepEqual(await (await local(call(gallery))).json(), { projects: [] })
  assert.equal((await local(call(gallery + '/missing'))).status, 404)
  const { api, create, action, edit, result, collections } = fixture()
  const first = await create({ ...sample, private: true, published: true, overview: 'Details' })
  const duplicate = await create()
  assert.equal(first.slug, 'test-project')
  assert.notEqual(first.slug, duplicate.slug)
  assert.equal(first.draft.private, undefined)
  assert.deepEqual(await result(gallery), { projects: [] })
  const published = await action(first, 'publish')
  assert.equal(published.publishedRevision, published.revision)
  const changed = await edit(published, { ...sample, name: 'Private edit', services: ['branding'] })
  assert.equal(changed.slug, first.slug)
  assert.equal(changed.publishedRevision, published.revision)
  assert.equal((await result(admin)).projects[0].draft.name, 'Private edit')
  const { projects } = await result(gallery)
  assert.equal(projects.length, 1)
  assert.equal(projects[0].name, sample.name)
  assert.deepEqual(projects[0].services, sample.services)
  for (const field of ['draft', 'published', 'revision', 'updatedAt', 'overview']) assert.equal(field in projects[0], false)
  const path = gallery + '/' + first.slug
  assert.equal((await result(path)).project.overview, 'Details')
  const production = await api(call(gallery), { deploy: { context: 'production' } })
  assert.deepEqual(await production.json(), { projects: [] })
  assert.ok(collections.has('portfolio_projects'))
  assert.ok(collections.has('portfolio_projects_preview'))
  const development = fixture({ localPreview: [] })
  await development.result(gallery)
  assert.ok(development.collections.has('portfolio_projects_local'))
  const republished = await action(changed, 'publish')
  assert.equal((await result(path)).project.name, 'Private edit')
  await action(republished, 'unpublish')
  assert.equal((await api(call(path))).status, 404)
  assert.deepEqual(await result(gallery), { projects: [] })
})

test('partial drafts, failed publication, malformed requests and conflicting updates', async () => {
  const { send, create } = fixture()
  const draft = await create({ name: 'Work in progress' })
  const path = admin + '/' + draft.id
  const publish = await send(path + '/publish', 'POST', { revision: draft.revision })
  assert.equal(publish.status, 422)
  assert.deepEqual(Object.keys((await publish.json()).errors).sort(), ['services', 'summary'])
  const update = () => send(path, 'PUT', { draft: sample, revision: draft.revision })
  const pair = await Promise.all([update(), update()])
  assert.deepEqual(pair.map(response => response.status).sort(), [200, 409])
  assert.equal((await send(path + '/publish', 'POST', { revision: draft.revision })).status, 409)
  assert.equal((await send(path, 'PUT', { draft: sample })).status, 422)
  assert.equal((await send(path + '/delete', 'POST', {})).status, 404)
  assert.equal((await send(path, 'POST', {})).status, 405)
  assert.equal((await send(admin, 'POST', { draft: { services: ['bogus'] } })).status, 422)
  assert.equal((await send(admin, 'POST', { draft: { images: [{ id: randomUUID() }] } })).status, 422)
  assert.equal((await send(admin, 'POST', { draft: sample }, { 'Content-Type': 'text/plain' })).status, 415)
  assert.equal((await send(admin, 'POST', { data: 'a'.repeat(128 * 1024) })).status, 413)
  assert.equal((await send(admin, 'POST', Buffer.from('{'), { 'Content-Type': 'application/json' })).status, 400)
})

const image = () => sharp({ create: { width: 1000, height: 1500, channels: 3, background: '#0e3e61' } })
test('uploads decode actual image content, keep aspect ratios, and reject oversized or forged files', async () => {
  const { send, result, files } = fixture()
  assert.equal((await send(upload, 'POST', Buffer.alloc(4 * 1024 * 1024 + 1))).status, 413)
  assert.equal((await send(upload, 'POST', Buffer.from('<svg />'))).status, 415)
  assert.equal((await send(upload, 'POST', Buffer.from('89504e470d0a1a0a', 'hex'))).status, 422)
  const jpeg = await image().jpeg().toBuffer()
  assert.equal((await send(upload, 'POST', jpeg)).status, 415)
  assert.equal(files.size, 0)
  for (const format of ['jpeg', 'webp', 'png']) {
    const { id } = await result(upload, 'POST', await image().toFormat(format).toBuffer(), { 'Content-Type': 'image/' + format })
    assert.equal((await send(publicImage + id)).status, 404)
    for (const [query, width] of [['', 1000], ['?size=card', 880]]) {
      const response = await send(upload + '/' + id + query)
      assert.equal(response.headers.get('cache-control'), 'no-store')
      assert.equal(response.headers.get('content-type'), 'image/webp')
      const meta = await sharp(Buffer.from(await response.arrayBuffer())).metadata()
      assert.equal(meta.width, width)
      assert.equal(meta.height, width * 1.5)
      assert.equal(meta.format, 'webp')
    }
  }
})

test('draft replacements stay private, archive protects shared files, only archived projects can be deleted', async () => {
  const { create, action, edit, remove, send, result, files } = fixture()
  const png = await image().png().toBuffer()
  const a = await result(upload, 'POST', png)
  const b = await result(upload, 'POST', png)
  const withImage = (file, alt) => ({ ...sample, images: [{ id: file.id, alt }], coverX: 12, coverY: 95 })
  const draft = await create(withImage(a, 'Old cover'))
  assert.equal((await remove(draft)).status, 409)
  const live = await action(draft, 'publish')
  const edited = await edit(live, withImage(b, 'Next cover'))
  const other = await create(withImage(a, 'Shared'))
  const archived = await action(other, 'archive')
  assert.equal((await result(gallery)).projects[0].coverAlt, 'Old cover')
  assert.equal((await send(publicImage + a.id)).status, 200)
  assert.equal((await send(publicImage + b.id)).status, 404)
  const next = await action(edited, 'publish')
  assert.equal((await result(gallery)).projects[0].coverAlt, 'Next cover')
  assert.equal((await send(publicImage + a.id)).status, 404)
  assert.equal((await send(publicImage + b.id + '?size=card')).status, 200)
  assert.equal(files.size, 4)
  const hidden = await action(next, 'archive')
  assert.equal((await send(publicImage + b.id + '?size=card')).status, 404)
  assert.equal((await send(gallery + '/' + hidden.slug)).status, 404)
  assert.equal((await remove(archived)).status, 204)
  assert.equal(files.size, 2)
  const restored = await action(hidden, 'restore')
  assert.equal(restored.archived, false)
  assert.equal(restored.publishedAt, null)
  assert.equal(restored.draft.coverId, b.id)
  assert.equal((await remove(hidden)).status, 409)
  assert.equal((await send(publicImage + b.id)).status, 404)
  await action(restored, 'publish')
  assert.equal((await send(publicImage + b.id)).status, 200)
})

test('local image files survive a new middleware instance and remain outside the build', async t => {
  const { path, remove } = await mkdtempDisposable(join(tmpdir(), 'seastem-image-test-'))
  t.after(remove)
  const images = localPortfolioImages(path)
  const data = new Uint8Array([1, 2, 3])
  const key = randomUUID() + '.webp'
  await images.set(key, data.buffer)
  assert.deepEqual(await localPortfolioImages(path).get(key), Buffer.from(data))
  assert.deepEqual(await images.list(), { blobs: [{ key }] })
  assert.ok(await images.getMetadata(key))
  await images.delete(key)
  assert.equal(await images.getMetadata(key), null)
})

test('Netlify Blobs emulator persists the two image sizes across requests and isolates production from previews', async t => {
  const temp = await mkdtempDisposable(join(tmpdir(), 'seastem-blobs-test-'))
  const token = randomUUID()
  const server = new BlobsServer({ directory: temp.path, token })
  t.after(async () => {
    await server.stop()
    await temp.remove()
    setEnvironmentContext({})
  })
  const { address } = await server.start()
  const fetchLocal = globalThis.fetch
  t.mock.method(globalThis, 'fetch', (resource, options) => {
    assert.equal(new URL(resource.url || resource).origin, new URL(address).origin)
    return fetchLocal(resource, options)
  })
  setEnvironmentContext({ apiURL: address, siteID: randomUUID(), token })
  const { api } = fixture({ netlify: true })
  const production = { deploy: { context: 'production' } }
  const preview = { deploy: { context: 'deploy-preview' } }
  const saved = await api(call(upload, 'POST', await image().png().toBuffer()), production)
  assert.equal(saved.status, 201)
  const { id } = await saved.json()
  for (const size of ['', '?size=card']) {
    const path = upload + '/' + id + size
    assert.equal((await api(call(path), preview)).status, 404)
    assert.equal((await api(call(path), production)).status, 200)
  }
  const draft = { ...sample, images: [{ id, alt: 'Cover' }] }
  assert.equal((await api(call(admin, 'POST', { draft }), preview)).status, 422)
  assert.equal((await api(call(admin, 'POST', { draft }), production)).status, 201)
})

test('abandoned image cleanup keeps recent uploads and checks archived, draft and published references', async () => {
  const { action, edit, create, imageStore, collections, files } = fixture()
  const makeImage = () => {
    const id = Date.now() + '-' + randomUUID()
    files.set(id + '.webp', true)
    files.set(id + '-card.webp', true)
    return { id, alt: 'Test image' }
  }
  const abandoned = makeImage()
  const published = makeImage()
  const draft = makeImage()
  const archived = makeImage()
  const project = await create({ ...sample, images: [published] })
  await edit(await action(project, 'publish'), { ...sample, images: [draft] })
  await action(await create({ ...sample, images: [archived] }), 'archive')
  const collection = collections.get('portfolio_projects_preview')
  await cleanAbandonedUploads(collection, imageStore)
  assert.equal(files.size, 8)
  await cleanAbandonedUploads(collection, imageStore, Date.now() + 8 * 24 * 60 * 60 * 1000)
  assert.equal(files.size, 6)
  assert.equal(files.has(abandoned.id + '.webp'), false)
  assert.equal(files.has(abandoned.id + '-card.webp'), false)
})
