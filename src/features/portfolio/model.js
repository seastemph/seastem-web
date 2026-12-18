import { websiteServices } from '../packages/definitions.js'
import { marketingServices } from '../marketing/definitions.js'

const shortNames = { seo: 'SEO', 'social-media': 'Social Media' }
export const serviceGroups = [
  { id: 'website', name: 'Website', services: websiteServices },
  { id: 'marketing', name: 'Marketing', services: marketingServices },
].map(group => ({
  ...group,
  services: group.services.map(service => ({
    ...service,
    name: service.id === 'seo' ? 'SEO' : service.name,
    shortName: shortNames[service.id] || service.name,
  })),
}))
const labels = new Map(serviceGroups.flatMap(group => group.services.map(item => [item.id, item.shortName])))

export function serviceLabels(services) {
  return services.map(id => labels.get(id)).filter(Boolean)
}

export function categoriesFor(services) {
  return serviceGroups.filter(group => group.services.some(item => services.includes(item.id))).map(group => group.id)
}

export const linkTypes = [
  { id: 'website', name: 'Visit website' },
  { id: 'figma', name: 'View Figma design' },
  { id: 'view-pdf', name: 'View PDF' },
  { id: 'download-pdf', name: 'Download PDF' },
  { id: 'social', name: 'View social media' },
  { id: 'other', name: 'View link' },
]

export function emptyProject() {
  return {
    name: '', summary: '', services: [], industry: '', year: '', client: '',
    overview: '', challenge: '', solution: '', results: '', quote: '',
    layout: 'grid', images: [], coverId: '', coverX: 50, coverY: 50,
    links: [], featured: false, order: 0,
  }
}

export function slugify(name) {
  return name.normalize('NFKD').replace(/\p{Mark}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').slice(0, 80).replace(/^-|-$/g, '') || 'project'
}

export function linkError(type, url) {
  if (!/^https?:\/\/[^\s\\]+$/i.test(url) || !URL.canParse(url)) return 'Enter a full link starting with https:// or http://.'
  const target = new URL(url)
  if (target.username || target.password) return 'Remove the sign-in details from this link.'
  if (type === 'figma' && (!['www.figma.com', 'figma.com'].includes(target.hostname) ||
    !/^\/(design|file|proto|slides|board|make|site)\/[^/]+/.test(target.pathname))) {
    return 'Paste a Figma design or prototype link with view access.'
  }
  return ''
}

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const imageId = /^[a-zA-Z0-9_-]{1,100}$/

// Keep only editor fields. Publication checks use the same rules in the browser and on the server.
export function validateProject(input, { publish = false } = {}) {
  const value = emptyProject()
  const errors = {}
  if (!isObject(input)) return { value, errors: { project: 'Enter a project draft.' } }

  function readText(raw, field, max) {
    if (raw === undefined) return ''
    if (typeof raw !== 'string' || raw.length > max) {
      errors[field] = 'Use up to ' + max + ' characters.'
      return ''
    }
    return raw.trim()
  }

  for (const [key, max] of Object.entries({
    name: 100, summary: 120, year: 4, industry: 100, client: 100, overview: 4000,
    challenge: 4000, solution: 4000, results: 4000, quote: 1500,
  })) value[key] = readText(input[key], key, max)
  if (publish) {
    if (!value.name) errors.name ??= 'Enter a project name.'
    if (!value.summary) errors.summary ??= 'Add a short description.'
    if (value.year && !/^[1-9]\d{3}$/.test(value.year)) errors.year = 'Use a four-digit year.'
  }

  if (input.services !== undefined && (!Array.isArray(input.services) || input.services.some(id => !labels.has(id)))) {
    errors.services = 'Choose services from the list.'
  } else {
    value.services = [...new Set(input.services)]
    if (publish && !value.services.length) errors.services = 'Select at least one service.'
  }

  if (input.featured !== undefined && typeof input.featured !== 'boolean') errors.featured = 'Choose whether to feature this project.'
  value.featured = input.featured === true
  for (const [key, max] of [['coverX', 100], ['coverY', 100], ['order', 9999]]) {
    const number = input[key] === undefined ? value[key] : input[key]
    if (!Number.isFinite(number) || number < 0 || number > max || (key === 'order' && !Number.isInteger(number))) {
      errors[key] = 'Enter a number from 0 to ' + max + '.'
    } else value[key] = number
  }
  if (input.layout !== undefined) {
    if (['grid', 'full', 'carousel'].includes(input.layout)) value.layout = input.layout
    else errors.layout = 'Choose a gallery layout.'
  }

  const ids = new Set()
  if (input.images !== undefined && (!Array.isArray(input.images) || input.images.length > 20)) {
    errors.images = 'Choose up to 20 images.'
  } else {
    for (const [i, image] of (input.images || []).entries()) {
      if (!isObject(image) || typeof image.id !== 'string' || !imageId.test(image.id) || ids.has(image.id)) {
        errors.images = 'Choose distinct images from the uploaded files.'
        continue
      }
      ids.add(image.id)
      const field = 'images.' + i
      const alt = readText(image.alt, field + '.alt', 250)
      if (publish && !alt) errors[field + '.alt'] ??= 'Describe this image before publishing.'
      value.images.push({ id: image.id, alt, caption: readText(image.caption, field + '.caption', 250) })
    }
    if (input.coverId && !ids.has(input.coverId)) errors.coverId = 'Select a cover from your images.'
    value.coverId = input.coverId || value.images[0]?.id || ''
  }

  if (input.links !== undefined && (!Array.isArray(input.links) || input.links.length > 8)) {
    errors.links = 'Add up to 8 links.'
  } else {
    for (const [i, link] of (input.links || []).entries()) {
      const field = 'links.' + i
      if (!isObject(link) || !linkTypes.some(item => item.id === link.type)) {
        errors[field + '.type'] = 'Choose a link type.'
        continue
      }
      const label = readText(link.label, field + '.label', 60)
      const url = readText(link.url, field + '.url', 2048)
      const issue = linkError(link.type, url)
      if (publish && issue) errors[field + '.url'] ??= issue
      value.links.push({ type: link.type, label, url })
    }
  }
  return { value, errors }
}
