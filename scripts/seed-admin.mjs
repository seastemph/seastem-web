import { connectCatalog } from '../server/packages-store.mjs'
import { mongoAdminAuth } from '../server/admin-auth-store.mjs'
import { seedAdmin } from '../server/admin-auth.mjs'

let connection
try {
  connection = connectCatalog(process.env)
  const created = await seedAdmin(mongoAdminAuth(connection.db, () => connection.client.connect()), process.env.ADMIN_INITIAL_PASSWORD)
  console.log(created
    ? 'Created Seastem admin. Open /admin and choose a new password on your first sign-in.'
    : 'The admin already exists. Its password and sessions were preserved.')
} catch (error) {
  console.error('Could not create the admin. Check MONGODB_URI, MONGODB_DB, ADMIN_INITIAL_PASSWORD, and database access.', error?.name)
  process.exitCode = 1
} finally {
  delete process.env.ADMIN_INITIAL_PASSWORD
  await connection?.client.close()
}
