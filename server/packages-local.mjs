import { Readable } from 'node:stream'
import { createPackageApi } from './packages-api.mjs'
import { packageSeeds } from '../src/features/packages/catalog.js'

export function localPackageMiddleware(env) {
  const api = createPackageApi({ env, localPreview: packageSeeds.filter(item => item.id === 'landing-page') })
  return async (incoming, outgoing, next) => {
    const url = new URL(incoming.url, `http://${incoming.headers.host || 'localhost'}`)
    if (!/^\/api\/(?:packages|marketing-packages|admin\/(?:packages|marketing-packages|auth))(?:\/|$)/.test(url.pathname)) return next()
    try {
      const hasBody = incoming.method !== 'GET' && incoming.method !== 'HEAD'
      const request = new Request(url, {
        method: incoming.method,
        headers: incoming.headers,
        ...(hasBody && { body: Readable.toWeb(incoming), duplex: 'half' }),
      })
      const response = await api(request)
      outgoing.writeHead(response.status, Object.fromEntries(response.headers))
      outgoing.end(await response.text())
    } catch (error) {
      next(error)
    }
  }
}
