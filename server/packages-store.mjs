import { MongoClient } from 'mongodb'
import { CatalogError, websiteTypes } from './packages-model.mjs'

export function connectCatalog(env) {
  if (!env.MONGODB_URI || !env.MONGODB_DB) {
    throw new CatalogError(503, 'catalog_setup', 'Package storage is not configured.')
  }
  const client = new MongoClient(env.MONGODB_URI, { serverSelectionTimeoutMS: 5000, maxPoolSize: 5 })
  const db = client.db(env.MONGODB_DB)
  const collection = db.collection('website_packages')
  return { client, db, collection }
}

function adminRecord(document) {
  return { id: document._id, revision: document.revision, draft: document.draft, published: document.published }
}

export function mongoCatalog(collection) {
  return {
    async listPublished() {
      const docs = await collection.find({ _id: { $in: websiteTypes }, published: { $type: 'object' } },
        { projection: { published: 1 } }).toArray()
      return websiteTypes.flatMap(id => docs.filter(doc => doc._id === id).map(doc => doc.published))
    },
    async listAdmin() {
      const docs = await collection.find({ _id: { $in: websiteTypes } }).toArray()
      if (docs.length !== websiteTypes.length) throw new CatalogError(503, 'seed_required', 'Initialize the package drafts using the catalog seed command.')
      return websiteTypes.map(id => adminRecord(docs.find(doc => doc._id === id)))
    },
    async write(id, revision, draft, publish) {
      const fields = publish ? { draft, published: draft } : { draft }
      const result = await collection.findOneAndUpdate(
        { _id: id, revision },
        { $set: fields, $inc: { revision: 1 } },
        { returnDocument: 'after', includeResultMetadata: false },
      )
      if (!result) throw new CatalogError(409, 'stale_revision', 'This package has changed. Reload it before saving again.')
      return adminRecord(result)
    },
  }
}
