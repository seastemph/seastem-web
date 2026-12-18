import test from 'node:test'
import assert from 'node:assert/strict'
import { packageSeeds } from '../src/features/packages/catalog.js'
import { marketingServices } from '../src/features/marketing/definitions.js'
import {
  categoriesFor, emptyProject, linkError, serviceGroups, serviceLabels, slugify, validateProject,
} from '../src/features/portfolio/model.js'

const draft = { ...emptyProject(), name: 'Seaside', summary: 'Packaging for a coastal coffee roaster.', services: ['branding'] }
const review = project => validateProject(project, { publish: true })

test('portfolio uses the package service IDs, independent of billing and prices', () => {
  assert.deepEqual(serviceGroups.map(group => group.services.map(item => item.id)),
    [packageSeeds, marketingServices].map(items => items.map(item => item.id)))
  assert.deepEqual(categoriesFor(['email', 'branding']), ['marketing'])
  assert.deepEqual(categoriesFor(['seo', 'booking-website', 'email']), ['website', 'marketing'])
  assert.deepEqual(categoriesFor(['landing-page', 'booking-website']), ['website'])
  assert.deepEqual(serviceLabels(['branding', 'social-media', 'seo']), ['Branding & Design', 'Social Media', 'SEO'])
})

test('drafts can be incomplete and branding can publish without a website or images', () => {
  assert.deepEqual(validateProject({}).value, emptyProject())
  assert.deepEqual(validateProject(emptyProject()).errors, {})
  assert.deepEqual(Object.keys(review(emptyProject()).errors), ['name', 'summary', 'services'])
  assert.deepEqual(review(draft), { value: draft, errors: {} })
  const input = { ...draft, services: ['branding', 'branding'], updatedAt: 'bogus', published: true, name: '  Seaside   ' }
  assert.deepEqual(review(input).value, draft)
  assert.equal(input.name, '  Seaside   ')
  assert.equal(slugify('Café & Design 2026'), 'cafe-design-2026')
  assert.ok(slugify('🌊'))
})

test('cover selection survives reordering and description errors identify the image', () => {
  const cover = { id: 'a', alt: 'Logo embossed on the bag', caption: 'Brand mark' }
  const next = { id: 'b', alt: '  ', caption: '' }
  const input = { ...draft, images: [next, cover], coverId: cover.id, coverX: 0, coverY: 72 }
  assert.deepEqual(validateProject(input).errors, {})
  assert.deepEqual(Object.keys(review(input).errors), ['images.0.alt'])
  next.alt = 'Packaging artwork'
  assert.deepEqual(review(input), { value: input, errors: {} })
  assert.equal(review({ ...input, coverId: '' }).value.coverId, 'b')
  assert.ok(review({ ...input, images: [cover, cover] }).errors.images)
  assert.ok(review({ ...input, coverId: 'x' }).errors.coverId)
  assert.ok(review({ ...input, images: [{ id: '../image' }] }).errors.images)
})

test('optional links support independent labels, view-only destinations and direct PDF URLs', () => {
  assert.equal(linkError('figma', 'https://www.figma.com/design/example/design?node-id=1-2'), '')
  assert.equal(linkError('figma', 'https://figma.com/proto/example/flow'), '')
  assert.ok(linkError('figma', 'https://www.figma.com.example.org/design/example/design'))
  assert.ok(linkError('figma', 'https://www.figma.com/settings'))
  for (const value of ['data:image/png,xyz', 'javascript:alert(1)', '//example.com', 'https://x:y@example.com', '']) {
    assert.ok(linkError('other', value))
  }
  const links = [{ type: 'download-pdf', url: 'https://example.org/brand.pdf', label: 'Brand guide' }]
  assert.deepEqual(review({ ...draft, links }).value.links, links)
  links.push({ type: 'other', url: '', label: '' })
  assert.deepEqual(validateProject({ ...draft, links }).errors, {})
  assert.deepEqual(Object.keys(review({ ...draft, links }).errors), ['links.1.url'])
})

test('invalid field types and out-of-range values produce editor errors without throwing', () => {
  for (const [field, value] of Object.entries({
    services: ['monthly-seo'], layout: 'invalid', summary: 'a'.repeat(121), year: '202x',
    order: 1.5, featured: 'yes', coverY: -1, coverX: 101, client: {}, quote: [],
    images: Array(21).fill(null), links: Array(9).fill(null),
  })) {
    assert.ok(review({ ...draft, [field]: value }).errors[field], field)
  }
  assert.ok(review(null).errors.project)
  assert.ok(review({ ...draft, images: [null] }).errors.images)
  assert.ok(review({ ...draft, links: [null] }).errors['links.0.type'])
})
