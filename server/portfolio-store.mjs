import { randomUUID } from 'node:crypto'
import { slugify, validateProject } from '../src/features/portfolio/model.js'
import { CatalogError } from './packages-model.mjs'
import { removeUnusedImages, verifyImages } from './portfolio-images.mjs'

const live = { archived: false, published: { $type: 'object' } }
const unpublished = { published: null, publishedAt: null, publishedRevision: null }
const missing = () => new CatalogError(404, 'not_found', 'Project not found.')
const conflict = () => new CatalogError(409, 'stale_revision', 'This project has changed. Reload it before saving again.')

function editorRecord({ _id, slug, draft, revision, archived, publishedAt, publishedRevision, updatedAt }) {
  return { id: _id, slug, draft, revision, archived, publishedAt, publishedRevision, updatedAt }
}

function card({ _id, slug, published }) {
  const { name, summary, services, industry, year, coverId, coverX, coverY, images } = published
  const coverAlt = images?.find(image => image.id === coverId)?.alt || ''
  return { id: _id, slug, name, summary, services, industry, year, coverId, coverX, coverY, coverAlt }
}

function imageIds(record) {
  return new Set([...(record?.draft.images || []), ...(record?.published?.images || [])].map(image => image.id))
}

export function mongoPortfolio(collection, getImages) {
  async function readProject(input, publish = false, known = new Set()) {
    const { value, errors } = validateProject(input, { publish })
    if (Object.keys(errors).length) {
      throw Object.assign(new CatalogError(422, 'invalid_project', Object.values(errors)[0]), { errors })
    }
    const added = value.images.filter(image => !known.has(image.id))
    if (added.length) await verifyImages(await getImages(), added)
    return value
  }

  async function cleanUp(before, after) {
    const retained = imageIds(after)
    const removed = [...imageIds(before)].filter(id => !retained.has(id))
    if (!removed.length) return
    try {
      await removeUnusedImages(collection, await getImages(), removed)
    } catch {
      // Do not fail a committed revision if a storage provider is temporarily unavailable.
      console.warn('Unused Portfolio images could not be removed.')
    }
  }

  return {
    async listPublished() {
      const records = await collection.find(live, {
        projection: {
          slug: 1, 'published.name': 1, 'published.summary': 1, 'published.services': 1,
          'published.industry': 1, 'published.year': 1, 'published.coverId': 1,
          'published.coverX': 1, 'published.coverY': 1, 'published.images.id': 1, 'published.images.alt': 1,
        },
        sort: { 'published.featured': -1, 'published.order': 1, publishedAt: -1, _id: 1 },
      }).toArray()
      return records.map(card)
    },
    async project(slug) {
      const record = await collection.findOne({ ...live, slug }, { projection: { published: 1 } })
      if (!record) throw missing()
      return { ...record.published, id: record._id, slug }
    },
    async usesImage(id) {
      return Boolean(await collection.findOne({ ...live, 'published.images.id': id }, { projection: { _id: 1 } }))
    },
    async listAdmin() {
      const records = await collection.find({}, { projection: { published: 0 }, sort: { updatedAt: -1 } }).toArray()
      return records.map(editorRecord)
    },
    async create(input) {
      const draft = await readProject(input)
      const id = randomUUID()
      const now = new Date()
      const record = {
        _id: id, slug: slugify(draft.name), revision: 1, draft, archived: false,
        ...unpublished, createdAt: now, updatedAt: now,
      }
      await collection.createIndexes([
        { key: { slug: 1 }, unique: true },
        { key: { 'published.images.id': 1 }, sparse: true },
        { key: { 'draft.images.id': 1 }, sparse: true },
      ])
      try {
        await collection.insertOne(record)
      } catch (error) {
        if (error.code !== 11000) throw error
        // Preserve existing links even for duplicate names and simultaneous creates.
        record.slug += '-' + id.slice(0, 8)
        await collection.insertOne(record)
      }
      return editorRecord(record)
    },
    async change(id, action, body) {
      const revision = body?.revision
      if (!Number.isSafeInteger(revision) || revision < 1) {
        throw new CatalogError(422, 'invalid_revision', 'Reload the project to get its current version.')
      }
      const before = await collection.findOne({ _id: id })
      if (!before) throw missing()
      if (before.revision !== revision) throw conflict()
      const archived = action === 'restore' || action === 'delete'
      if (before.archived !== archived) {
        throw new CatalogError(409, 'invalid_state', archived ? 'Archive this project first.' : 'Restore this project first.')
      }
      // Apply every state change conditionally. Another editor may have saved during validation.
      const filter = { _id: id, revision, archived }
      if (action === 'delete') {
        if (!(await collection.deleteOne(filter)).deletedCount) throw conflict()
        await cleanUp(before, null)
        return
      }
      const fields = { updatedAt: new Date() }
      if (action === 'save') {
        fields.draft = await readProject(body.draft, false, imageIds(before))
      } else if (action === 'publish') {
        fields.published = await readProject(before.draft, true)
        fields.publishedAt = fields.updatedAt
        fields.publishedRevision = revision + 1
      } else {
        Object.assign(fields, unpublished, { archived: action === 'archive' })
      }
      const after = await collection.findOneAndUpdate(filter,
        { $set: fields, $inc: { revision: 1 } }, { returnDocument: 'after', includeResultMetadata: false })
      if (!after) throw conflict()
      await cleanUp(before, after)
      return editorRecord(after)
    },
  }
}
