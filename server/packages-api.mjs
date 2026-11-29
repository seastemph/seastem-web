import { createAdminAuth } from './admin-auth.mjs'
import { mongoAdminAuth } from './admin-auth-store.mjs'
import { CatalogError, readPackage, websiteTypes } from './packages-model.mjs'
import { connectCatalog, mongoCatalog } from './packages-store.mjs'
import { databaseFailureDetails } from './packages-diagnostics.mjs'
import { marketingGroupIds, readMarketingPackage } from './marketing-model.mjs'
import { mongoMarketingCatalog } from './marketing-store.mjs'

const draftByteLimit = 128 * 1024

function json(value, status = 200, headers = {}) {
  return Response.json(value, { status, headers: { 'Cache-Control': 'no-store', ...headers } })
}

async function readMutation(request) {
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new CatalogError(415, 'content_type', 'Send package changes as JSON.')
  }
  let bytes = 0
  const chunks = []
  for await (const chunk of request.body ?? []) {
    bytes += chunk.byteLength
    if (bytes > draftByteLimit) throw new CatalogError(413, 'too_large', 'The package exceeds the editor size limit.')
    chunks.push(chunk)
  }
  let body
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new CatalogError(400, 'invalid_json', 'The package changes could not be read.')
  }
  if (!Number.isSafeInteger(body?.revision) || body.revision < 0) {
    throw new CatalogError(422, 'invalid_revision', 'Reload the package to get its current version.')
  }
  return body
}

const routeNotFound = () => json({ code: 'not_found', error: 'Package route not found.' }, 404)
const wrongMethod = allow => json({ code: 'method', error: 'Unsupported request method.' }, 405, { Allow: allow })

export function createPackageApi({ env, store, marketingStore, auth, localPreview, connect = connectCatalog }) {
  // Reuse a healthy pool across warm invocations, but retire a failed generation.
  let connection
  function database() {
    if (!connection) {
      const { client, db, collection } = connect(env)
      let pending
      let closing
      const entry = {
        failed: false,
        ready() {
          pending ??= Promise.resolve().then(() => client.connect()).catch(error => {
            entry.failed = true
            throw error
          })
          return pending
        },
        close() {
          // A cleanup failure must not replace the original connection error.
          closing ??= Promise.resolve().then(() => client.close()).catch(() => {})
          return closing
        },
        store: mongoCatalog(collection),
        marketingStore: mongoMarketingCatalog(db.collection('marketing_packages')),
      }
      entry.auth = createAdminAuth({ store: mongoAdminAuth(db, entry.ready), secureCookies: !localPreview })
      connection = entry
    }
    return connection
  }
  return async function handlePackageRequest(request) {
    // Retain this request's generation: a late failure must not discard a newer pool.
    let active
    async function storage(marketing = false) {
      const injected = marketing ? marketingStore : store
      if (injected) return injected
      active ??= database()
      await active.ready()
      return marketing ? active.marketingStore : active.store
    }
    function authentication() {
      if (auth) return auth
      active ??= database()
      // Cookie validation can reject a signed-out request without connecting to MongoDB.
      return active.auth
    }
    try {
      const path = new URL(request.url).pathname.replace(/\/$/, '')
      if (path.startsWith('/api/admin/auth/')) return await authentication().handle(request)
      if (path === '/api/packages' || path === '/api/marketing-packages') {
        if (request.method !== 'GET') return wrongMethod('GET')
        const marketing = path === '/api/marketing-packages'
        // Marketing seed copy is editorial draft content, never a public fallback.
        if (localPreview && !env.MONGODB_URI && !env.MONGODB_DB) return json({ packages: marketing ? [] : localPreview })
        const catalog = await storage(marketing)
        return json({ packages: await catalog.listPublished() })
      }
      const route = /^\/api\/admin\/(packages|marketing-packages)(?:\/([a-z0-9-]+)(\/publish)?)?$/.exec(path)
      if (!route) return routeNotFound()
      await authentication().requireEditor(request)
      const [, catalogType, id, publishPath] = route
      const marketing = catalogType === 'marketing-packages'
      if (!id) {
        if (request.method !== 'GET') return wrongMethod('GET')
        const catalog = await storage(marketing)
        return json({ packages: await catalog.listAdmin() })
      }
      if (!(marketing ? marketingGroupIds : websiteTypes).includes(id)) return routeNotFound()
      const publish = Boolean(publishPath)
      const method = publish ? 'POST' : 'PUT'
      if (request.method !== method) return wrongMethod(method)
      const { revision, draft } = await readMutation(request)
      const values = (marketing ? readMarketingPackage : readPackage)(draft, id, publish)
      const catalog = await storage(marketing)
      return json({ package: await catalog.write(id, revision, values, publish) })
    } catch (error) {
      if (error instanceof CatalogError) return json({ code: error.code, error: error.message }, error.status)
      if (active && (active.failed || ['MongoTopologyClosedError', 'MongoNotConnectedError'].includes(error?.name))) {
        if (connection === active) connection = undefined
        await active.close()
      }
      // Do not replay operations: a write may have succeeded before its response failed.
      // Log only allowlisted metadata; driver messages can contain credentials or hosts.
      console.error('Package catalog request failed', JSON.stringify(databaseFailureDetails(error)))
      return json({ code: 'unavailable', error: 'Package storage is unavailable. Please try again.' }, 503)
    }
  }
}
