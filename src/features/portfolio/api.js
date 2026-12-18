const publicPath = '/api/portfolio'
const adminPath = '/api/admin/portfolio'
const maxUpload = 4 * 1024 * 1024

async function request(url, { method = 'GET', signal, data, file } = {}) {
  const timeout = AbortSignal.timeout(file ? 60000 : 20000)
  let response
  try {
    response = await fetch(url, {
      method,
      cache: 'no-store',
      credentials: 'same-origin',
      headers: data ? { 'Content-Type': 'application/json' } : undefined,
      body: file || (data && JSON.stringify(data)),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new Error('Unable to reach the portfolio. Check your connection and try again.', { cause: error })
  }
  if (response.status === 204) return null
  const result = await response.json().catch(() => null)
  if (!response.ok || !result) {
    const error = new Error(result?.error || 'The portfolio is unavailable. Please try again.')
    error.status = response.status
    error.code = result?.code
    error.errors = result?.errors
    throw error
  }
  return result
}

async function projects(path, signal) {
  const result = await request(path, { signal })
  if (!Array.isArray(result?.projects)) throw new Error('Could not load the projects. Please try again.')
  return result.projects
}

export const loadPortfolio = signal => projects(publicPath, signal)
export const loadAdminProjects = signal => projects(adminPath, signal)

async function project(path, options) {
  const result = await request(path, options)
  if (!result?.project?.id) throw new Error('The server did not return the project. Reload to check its status.')
  return result.project
}

export const loadProject = (slug, signal) => project(publicPath + '/' + encodeURIComponent(slug), { signal })

export function saveProject(id, draft, revision) {
  return id
    ? project(adminPath + '/' + encodeURIComponent(id), { method: 'PUT', data: { draft, revision } })
    : project(adminPath, { method: 'POST', data: { draft } })
}

export async function projectAction(id, action, revision) {
  const path = adminPath + '/' + encodeURIComponent(id)
  if (action === 'delete') {
    await request(path, { method: 'DELETE', data: { revision } })
    return null
  }
  return project(path + '/' + encodeURIComponent(action), { method: 'POST', data: { revision } })
}

export function imageUrl(id, admin = false, card = false) {
  return (admin ? adminPath : publicPath) + '-images/' + encodeURIComponent(id) + (card ? '?size=card' : '')
}

// Small originals go directly to the server for a single encode. Scale larger screenshots
// proportionally and keep their full height before the server creates the display sizes.
async function uploadPayload(file) {
  if (!file?.size || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Choose a JPG, PNG or WebP image.')
  }
  if (file.size <= maxUpload) return file
  const bitmap = await createImageBitmap(file).catch(() => null)
  if (!bitmap) throw new Error('This image could not be opened. Try a different file.')
  const canvas = document.createElement('canvas')
  try {
    let scale = Math.min(1, 2560 / bitmap.width, 14000 / bitmap.height, Math.sqrt(16000000 / (bitmap.width * bitmap.height)))
    for (let i = 0; i < 4; i++) {
      canvas.width = Math.max(1, Math.round(bitmap.width * scale))
      canvas.height = Math.max(1, Math.round(bitmap.height * scale))
      canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', 0.9 - i * 0.05))
      if (blob && blob.size <= maxUpload) return blob
      scale *= 0.8
    }
    throw new Error('This image is too large. Try a smaller version.')
  } finally {
    bitmap.close()
    canvas.width = canvas.height = 0
  }
}

export async function uploadImage(file) {
  const result = await request(adminPath + '-images', { method: 'POST', file: await uploadPayload(file) })
  if (!result?.id) throw new Error('The image upload was not confirmed. Try again.')
  return result.id
}
