import { Readable } from 'node:stream'
import { mkdir, readdir, readFile, stat, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createPackageApi } from './packages-api.mjs'
import { packageSeeds } from '../src/features/packages/catalog.js'

// This directory is gitignored and denied to Vite's static file server.
export function localPortfolioImages(directory = '.seastem-portfolio.local') {
  function missing(error) {
    if (error.code === 'ENOENT') return null
    throw error
  }
  return {
    async set(key, data) {
      await mkdir(directory, { recursive: true })
      await writeFile(join(directory, key), new Uint8Array(data), { flag: 'wx' })
    },
    get: key => readFile(join(directory, key)).catch(missing),
    getMetadata: key => stat(join(directory, key)).catch(missing),
    delete: key => unlink(join(directory, key)).catch(missing),
    async list() {
      const files = await readdir(directory).catch(missing)
      return { blobs: (files || []).map(key => ({ key })) }
    },
  }
}

export function localPackageMiddleware(env) {
  const api = createPackageApi({
    env, localPreview: packageSeeds.filter(item => item.id === 'landing-page'),
    portfolioImages: localPortfolioImages(),
  })
  return async (incoming, outgoing, next) => {
    const url = new URL(incoming.url, `http://${incoming.headers.host || 'localhost'}`)
    if (!/^\/api\/(?:(?:admin\/)?(?:packages|marketing-packages|portfolio|portfolio-images)|admin\/auth)(?:\/|$)/.test(url.pathname)) return next()
    try {
      const hasBody = incoming.method !== 'GET' && incoming.method !== 'HEAD'
      const request = new Request(url, {
        method: incoming.method,
        headers: incoming.headers,
        ...(hasBody && { body: Readable.toWeb(incoming), duplex: 'half' }),
      })
      const response = await api(request)
      outgoing.writeHead(response.status, Object.fromEntries(response.headers))
      outgoing.end(Buffer.from(await response.arrayBuffer()))
    } catch (error) {
      next(error)
    }
  }
}
