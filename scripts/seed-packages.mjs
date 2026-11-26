import { packageSeeds } from '../src/features/packages/catalog.js'
import { readPackage } from '../server/packages-model.mjs'
import { connectCatalog } from '../server/packages-store.mjs'

let connection
try {
  connection = connectCatalog(process.env)
  // A rerun only creates missing drafts, even if a previous run stopped partway.
  const records = packageSeeds.map(seed => ({
    updateOne: {
      filter: { _id: seed.id },
      update: { $setOnInsert: { revision: 0, draft: readPackage(seed, seed.id, false), published: null } },
      upsert: true,
    },
  }))
  const result = await connection.collection.bulkWrite(records)
  console.log(`Created ${result.upsertedCount} package draft(s). Open /admin to preview and publish.`)
} catch (error) {
  console.error('Could not initialize package drafts. Check MONGODB_URI, MONGODB_DB, database access, and seed data.', error?.name)
  process.exitCode = 1
} finally {
  await connection?.client.close()
}
