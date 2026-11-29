import { CatalogError } from './packages-model.mjs'
import { marketingGroupIds, publishedMarketingPackage } from './marketing-model.mjs'

function adminRecord(document) {
  return { id: document._id, revision: document.revision, draft: document.draft, published: document.published }
}

export function mongoMarketingCatalog(collection) {
  return {
    async listPublished() {
      const docs = await collection.find({ _id: { $in: marketingGroupIds }, published: { $type: 'object' } },
        { projection: { published: 1 } }).toArray()
      return marketingGroupIds.flatMap(id => docs
        .filter(doc => doc._id === id && doc.published?.plans?.length > 0)
        .map(doc => doc.published))
    },
    async listAdmin() {
      const docs = await collection.find({ _id: { $in: marketingGroupIds } }).toArray()
      if (docs.length !== marketingGroupIds.length) {
        throw new CatalogError(503, 'marketing_seed_required', 'Initialize marketing drafts with npm run marketing:seed, then reload.')
      }
      return marketingGroupIds.map(id => adminRecord(docs.find(doc => doc._id === id)))
    },
    async write(id, revision, draft, publish) {
      const fields = publish ? { draft, published: publishedMarketingPackage(draft) } : { draft }
      const result = await collection.findOneAndUpdate(
        { _id: id, revision }, { $set: fields, $inc: { revision: 1 } },
        { returnDocument: 'after', includeResultMetadata: false },
      )
      if (!result) throw new CatalogError(409, 'stale_revision', 'This package has changed. Reload it before saving again.')
      return adminRecord(result)
    },
  }
}
