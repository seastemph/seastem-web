import { createAdminAuth } from './admin-auth.mjs'
import { mongoAdminAuth } from './admin-auth-store.mjs'
import { CatalogError, readPackage, websiteTypes } from './packages-model.mjs'
import { connectCatalog, mongoCatalog } from './packages-store.mjs'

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

export function createPackageApi({ env, store, auth, localPreview }) {
  // The driver connects lazily. Keep its pool across requests and warm invocations.
  let connection
  function database() {
    connection ??= connectCatalog(env)
    return connection
  }
  function storage() {
    store ??= mongoCatalog(database().collection)
    return store
  }
  function authentication() {
    auth ??= createAdminAuth({ store: mongoAdminAuth(database().db), secureCookies: !localPreview })
    return auth
  }
  return async function handlePackageRequest(request) {
    try {
      const path = new URL(request.url).pathname.replace(/\/$/, '')
      if (path.startsWith('/api/admin/auth/')) return await authentication().handle(request)
      if (path === '/api/packages') {
        if (request.method !== 'GET') return wrongMethod('GET')
        if (localPreview && !env.MONGODB_URI && !env.MONGODB_DB) return json({ packages: localPreview })
        return json({ packages: await storage().listPublished() })
      }
      const route = /^\/api\/admin\/packages(?:\/([a-z0-9-]+)(\/publish)?)?$/.exec(path)
      if (!route) return routeNotFound()
      await authentication().requireEditor(request)
      const [, id, publishPath] = route
      if (!id) {
        if (request.method !== 'GET') return wrongMethod('GET')
        return json({ packages: await storage().listAdmin() })
      }
      if (!websiteTypes.includes(id)) return routeNotFound()
      const publish = Boolean(publishPath)
      const method = publish ? 'POST' : 'PUT'
      if (request.method !== method) return wrongMethod(method)
      const { revision, draft } = await readMutation(request)
      const values = readPackage(draft, id, publish)
      return json({ package: await storage().write(id, revision, values, publish) })
    } catch (error) {
      if (error instanceof CatalogError) return json({ code: error.code, error: error.message }, error.status)
      // Driver errors may contain connection details. Only log the error class.
      console.error('Package catalog request failed', error?.name)
      return json({ code: 'unavailable', error: 'Package storage is unavailable. Please try again.' }, 503)
    }
  }
}
