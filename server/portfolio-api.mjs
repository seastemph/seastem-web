import { json, readJson, wrongMethod } from './catalog-http.mjs'
import { mongoPortfolio } from './portfolio-store.mjs'
import { cleanAbandonedUploads, netlifyImages, readImage, uploadImage } from './portfolio-images.mjs'

const notFound = () => json({ code: 'not_found', error: 'Portfolio item not found.' }, 404)
const collections = {
  production: 'portfolio_projects',
  preview: 'portfolio_projects_preview',
  local: 'portfolio_projects_local',
}
const sweepAfter = new Map()

export async function handlePortfolioRequest(request, path, { authentication, scope, collection, images, emptyPreview }) {
  const admin = path.startsWith('/api/admin/')
  if (admin) await authentication().requireEditor(request)
  const getImages = () => images ?? netlifyImages(scope)
  const store = async () => mongoPortfolio(await collection(collections[scope]), getImages)
  const method = request.method

  const media = /^\/api\/(?:admin\/)?portfolio-images(?:\/(\d{13}-[a-f0-9-]{36}))?$/.exec(path)
  if (media) {
    const id = media[1]
    if (!id) {
      if (!admin) return notFound()
      if (method !== 'POST') return wrongMethod('POST')
      const imageStore = await getImages()
      const uploaded = await uploadImage(request, imageStore)
      // Avoid listing the entire store for each file of a multi-image upload.
      if (Date.now() >= (sweepAfter.get(scope) || 0)) {
        sweepAfter.set(scope, Date.now() + 60 * 60 * 1000)
        try {
          await cleanAbandonedUploads(await collection(collections[scope]), imageStore)
        } catch {
          console.warn('Abandoned Portfolio images could not be checked.')
        }
      }
      return json({ id: uploaded }, 201)
    }
    if (method !== 'GET') return wrongMethod('GET')
    if (!admin) {
      if (emptyPreview) return notFound()
      const portfolio = await store()
      if (!await portfolio.usesImage(id)) return notFound()
    }
    return readImage(await getImages(), id, new URL(request.url).searchParams.get('size') === 'card')
  }

  if (!admin) {
    const match = /^\/api\/portfolio(?:\/([a-z0-9-]{1,100}))?$/.exec(path)
    if (!match) return notFound()
    if (method !== 'GET') return wrongMethod('GET')
    if (emptyPreview) return match[1] ? notFound() : json({ projects: [] })
    const portfolio = await store()
    return match[1] ? json({ project: await portfolio.project(match[1]) }) : json({ projects: await portfolio.listPublished() })
  }

  const match = /^\/api\/admin\/portfolio(?:\/([a-f0-9-]{36})(?:\/(publish|unpublish|archive|restore))?)?$/.exec(path)
  if (!match) return notFound()
  const [, id, action] = match
  if (!id) {
    if (method !== 'GET' && method !== 'POST') return wrongMethod('GET, POST')
    const portfolio = await store()
    if (method === 'GET') return json({ projects: await portfolio.listAdmin() })
    const body = await readJson(request)
    return json({ project: await portfolio.create(body?.draft) }, 201)
  }
  if (action ? method !== 'POST' : !['PUT', 'DELETE'].includes(method)) return wrongMethod(action ? 'POST' : 'PUT, DELETE')
  const body = await readJson(request)
  const portfolio = await store()
  const project = await portfolio.change(id, action || (method === 'DELETE' ? 'delete' : 'save'), body)
  return project ? json({ project }) : new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } })
}
