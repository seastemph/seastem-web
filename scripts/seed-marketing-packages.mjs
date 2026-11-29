import { marketingSeeds } from '../src/features/marketing/catalog.js'
import { readMarketingPackage } from '../server/marketing-model.mjs'
import { connectCatalog } from '../server/packages-store.mjs'

export function marketingSeedOperations() {
  return marketingSeeds.map(seed => ({
    updateOne: {
      filter: { _id: seed.id },
      update: { $setOnInsert: { revision: 0, draft: readMarketingPackage(seed, seed.id, false), published: null } },
      upsert: true,
    },
  }))
}

export async function seedMarketingPackages(env) {
  let connection
  try {
    connection = connectCatalog(env)
    await connection.client.connect()
    const result = await connection.db.collection('marketing_packages').bulkWrite(marketingSeedOperations())
    return result.upsertedCount
  } finally {
    await connection?.client.close()
  }
}

if (import.meta.main) {
  try {
    const count = await seedMarketingPackages(process.env)
    console.log(`Created ${count} marketing draft group(s). Monthly prices start at 0. Review content and set prices in /admin before publishing.`)
  } catch (error) {
    console.error('Could not initialize marketing drafts. Check MONGODB_URI, MONGODB_DB and database access.', error?.name)
    process.exitCode = 1
  }
}
