import { CatalogError } from './packages-model.mjs'

export function json(value, status = 200, headers = {}) {
  return Response.json(value, { status, headers: { 'Cache-Control': 'no-store', ...headers } })
}

export function wrongMethod(allow) {
  return json({ code: 'method', error: 'Unsupported request method.' }, 405, { Allow: allow })
}

export function contentType(request) {
  return request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
}

export async function readBytes(request, limit, message) {
  let bytes = 0
  const chunks = []
  for await (const chunk of request.body ?? []) {
    bytes += chunk.byteLength
    if (bytes > limit) throw new CatalogError(413, 'too_large', message)
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}

export async function readJson(request) {
  if (contentType(request) !== 'application/json') {
    throw new CatalogError(415, 'content_type', 'Send changes as JSON.')
  }
  const bytes = await readBytes(request, 128 * 1024, 'The draft exceeds the editor size limit.')
  try {
    return JSON.parse(bytes.toString('utf8'))
  } catch {
    throw new CatalogError(400, 'invalid_json', 'The changes could not be read.')
  }
}
