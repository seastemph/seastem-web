import assert from 'node:assert/strict'
import test from 'node:test'
import { createPackageApi } from '../server/packages-api.mjs'
import { CatalogError } from '../server/packages-model.mjs'
import { readMarketingPackage, publishedMarketingPackage } from '../server/marketing-model.mjs'
import { mongoMarketingCatalog } from '../server/marketing-store.mjs'
import { marketingSeeds } from '../src/features/marketing/catalog.js'
import { marketingSeedOperations } from '../scripts/seed-marketing-packages.mjs'
import { packageSeeds } from '../src/features/packages/catalog.js'

const env = {}
const approvedAuth = { requireEditor: async () => ({ email: 'seastemph@gmail.com' }) }
const monthly = marketingSeeds[0]
const oneTime = marketingSeeds.find(group => group.id === 'one-time-social-media')

function call(path, method = 'GET', payload, token) {
  const headers = {}
  if (token) headers.Cookie = `seastem_admin=${token}`
  if (method !== 'GET') headers.Origin = 'http://localhost'
  if (payload) headers['Content-Type'] = 'application/json'
  return new Request('http://localhost' + path, { method, headers, body: payload && JSON.stringify(payload) })
}

function readyMonthly() {
  const group = structuredClone(monthly)
  group.plans.forEach((plan, index) => { plan.prices = { PHP: 5000 + index * 1000, USD: 150 + index * 50 } })
  return group
}

function collectionFixture() {
  const docs = marketingSeeds.map(seed => ({ _id: seed.id, revision: 0, draft: structuredClone(seed), published: null }))
  return {
    docs,
    find(filter) {
      return { async toArray() {
        return structuredClone(docs.filter(doc => filter._id.$in.includes(doc._id) && (!filter.published || doc.published)))
      } }
    },
    async findOneAndUpdate(filter, update, options) {
      assert.equal(options.returnDocument, 'after')
      const doc = docs.find(item => item._id === filter._id && item.revision === filter.revision)
      if (!doc) return null
      Object.assign(doc, structuredClone(update.$set))
      doc.revision += update.$inc.revision
      return structuredClone(doc)
    },
  }
}

test('initial marketing content has 22 unpublished drafts with zero monthly prices and custom-quote projects', () => {
  assert.equal(marketingSeeds.length, 7)
  assert.equal(marketingSeeds.reduce((sum, group) => sum + group.plans.length, 0), 22)
  for (const group of marketingSeeds) {
    assert.deepEqual(readMarketingPackage(group, group.id, false), group)
    for (const plan of group.plans) assert.deepEqual(plan.prices, group.billing === 'monthly' ? { PHP: 0, USD: 0 } : null)
  }
  const operations = marketingSeedOperations()
  assert.equal(operations.length, 7)
  for (const { updateOne } of operations) {
    assert.deepEqual(Object.keys(updateOne.update), ['$setOnInsert'])
    assert.equal(updateOne.update.$setOnInsert.published, null)
    assert.equal(updateOne.upsert, true)
  }
})

test('monthly drafts accept 0 but visible plans require both independently authored prices on publication', () => {
  assert.throws(() => readMarketingPackage(monthly, monthly.id, true), /positive .* PHP price/)
  const group = readyMonthly()
  group.plans[0].prices.USD = 0
  assert.throws(() => readMarketingPackage(group, group.id, true), /positive .* USD price/)
  group.plans[0].prices.USD = 123.45
  assert.equal(readMarketingPackage(group, group.id, true).plans[0].prices.USD, 123.45)
  for (const invalid of [-1, 0.001, null, '100', Infinity]) {
    group.plans[0].prices.PHP = invalid
    assert.throws(() => readMarketingPackage(group, group.id, false), { code: 'invalid_package' })
  }
})

test('publication requires complete visible content and filters hidden plans without deleting draft work', () => {
  for (const field of ['name', 'scope', 'summaryNote']) {
    const group = readyMonthly()
    group.plans[0][field] = ' '
    assert.throws(() => readMarketingPackage(group, group.id, true), { code: 'invalid_package' })
  }
  for (const inclusions of [[], [' ']]) {
    const group = readyMonthly()
    group.plans[0].inclusions = inclusions
    assert.throws(() => readMarketingPackage(group, group.id, true), { code: 'invalid_package' })
  }
  const group = readyMonthly()
  Object.assign(group.plans[1], { visible: false, name: '', prices: { PHP: 0, USD: 0 }, inclusions: [], scope: '', summaryNote: '' })
  const draft = readMarketingPackage(group, group.id, true)
  const published = publishedMarketingPackage(draft)
  assert.equal(draft.plans.length, 3)
  assert.deepEqual(published.plans.map(plan => plan.id), ['starter', 'pro'])
  assert.ok(published.plans.every(plan => plan.visible))
  group.plans.forEach(plan => { plan.visible = false })
  assert.equal(publishedMarketingPackage(readMarketingPackage(group, group.id, true)).plans.length, 0)
})

test('rejects mismatched service/billing, duplicate or foreign plan IDs and invalid one-time prices', () => {
  for (const change of [
    group => { group.service = 'branding' },
    group => { group.billing = 'monthly' },
    group => { group.plans[0].id = group.plans[1].id },
    group => { group.plans[0].id = 'logo-design' },
    group => { group.plans.pop() },
    group => { group.plans[0].prices = { PHP: 0, USD: 0 } },
    group => { group.plans[0].delivery = '' },
    group => { group.plans[0].name = 123 },
  ]) {
    const group = structuredClone(oneTime)
    change(group)
    assert.throws(() => readMarketingPackage(group, group.id, true), { code: 'invalid_package' })
  }
  assert.deepEqual(readMarketingPackage(oneTime, oneTime.id, true), oneTime)
})

test('every marketing editor route rejects missing, invalid and temporary-password sessions before storage', async () => {
  const seen = []
  const auth = { requireEditor(request) {
    seen.push(new URL(request.url).pathname)
    const bootstrap = request.headers.get('cookie') === 'seastem_admin=bootstrap'
    throw new CatalogError(bootstrap ? 403 : 401, bootstrap ? 'password_change_required' : 'sign_in_required', 'Access denied.')
  } }
  const api = createPackageApi({ env, auth, connect: () => { throw new Error('Storage must not be accessed') } })
  for (const [path, method] of [
    ['/api/admin/marketing-packages', 'GET'],
    ['/api/admin/marketing-packages/monthly-social-media', 'PUT'],
    ['/api/admin/marketing-packages/monthly-social-media/publish', 'POST'],
  ]) {
    for (const token of [undefined, 'invalid', 'bootstrap']) {
      assert.equal((await api(call(path, method, null, token))).status, token === 'bootstrap' ? 403 : 401)
    }
  }
  assert.equal(seen.length, 9)
})

test('marketing drafts stay private; publication is versioned, filters hidden work and can withdraw all plans', async () => {
  const collection = collectionFixture()
  const api = createPackageApi({ env, marketingStore: mongoMarketingCatalog(collection), auth: approvedAuth })
  const path = '/api/admin/marketing-packages/' + monthly.id
  assert.deepEqual(await (await api(call('/api/marketing-packages'))).json(), { packages: [] })
  const draft = readyMonthly()
  draft.plans[1].visible = false
  const save = await api(call(path, 'PUT', { revision: 0, draft }, 'editor'))
  assert.equal(save.status, 200)
  assert.equal((await save.json()).package.published, null)
  assert.deepEqual(await (await api(call('/api/marketing-packages', 'GET', null, 'editor'))).json(), { packages: [] })
  assert.equal((await api(call(path + '/publish', 'POST', { revision: 0, draft }, 'editor'))).status, 409)
  assert.equal((await api(call(path + '/publish', 'POST', { revision: 1, draft }, 'editor'))).status, 200)
  const response = await api(call('/api/marketing-packages'))
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.deepEqual(await response.json(), { packages: [publishedMarketingPackage(draft)] })
  const saved = (await (await api(call('/api/admin/marketing-packages', 'GET', null, 'editor'))).json()).packages[0]
  assert.equal(saved.draft.plans.length, 3)
  assert.equal(saved.published.plans.length, 2)
  draft.plans.forEach(plan => { plan.visible = false })
  assert.equal((await api(call(path + '/publish', 'POST', { revision: 2, draft }, 'editor'))).status, 200)
  assert.deepEqual(await (await api(call('/api/marketing-packages'))).json(), { packages: [] })
})

test('marketing validation and initialization failures do not block website reads or writes', async () => {
  let websiteWrites = 0
  const store = { listPublished: async () => [packageSeeds[0]], write: async () => { websiteWrites++; return {} } }
  const api = createPackageApi({ env, store, marketingStore: mongoMarketingCatalog({ find: () => ({ toArray: async () => [] }) }), auth: approvedAuth })
  const missing = await api(call('/api/admin/marketing-packages', 'GET', null, 'editor'))
  assert.equal(missing.status, 503)
  assert.equal((await missing.json()).code, 'marketing_seed_required')
  assert.equal((await api(call('/api/admin/marketing-packages/monthly-social-media/publish', 'POST', { revision: 0, draft: monthly }, 'editor'))).status, 422)
  assert.equal((await api(call('/api/packages'))).status, 200)
  assert.equal((await api(call('/api/admin/packages/landing-page', 'PUT', { revision: 0, draft: packageSeeds[0] }, 'editor'))).status, 200)
  assert.equal(websiteWrites, 1)
})

test('public marketing never falls back to editorial seeds and routes enforce method, IDs and revision', async () => {
  const local = createPackageApi({ env, localPreview: [packageSeeds[0]], auth: approvedAuth })
  assert.deepEqual(await (await local(call('/api/marketing-packages'))).json(), { packages: [] })
  assert.equal((await createPackageApi({ env })(call('/api/marketing-packages'))).status, 503)
  assert.equal((await local(call('/api/marketing-packages', 'POST', {}))).status, 405)
  assert.equal((await local(call('/api/admin/marketing-packages/monthly-branding', 'PUT', { revision: 0, draft: monthly }, 'editor'))).status, 404)
  assert.equal((await local(call('/api/admin/marketing-packages/' + monthly.id, 'PUT', { draft: monthly }, 'editor'))).status, 422)
})

test('website and marketing requests use the same awaited connection pool', async () => {
  let connected = false
  let connections = 0
  const website = { find: () => ({ toArray: async () => { assert.ok(connected); return [] } }) }
  const marketing = { find: () => ({ toArray: async () => { assert.ok(connected); return [] } }) }
  const api = createPackageApi({
    env: { MONGODB_URI: 'mongodb://unused.invalid', MONGODB_DB: 'test' }, auth: approvedAuth,
    connect: () => ({
      client: { async connect() { connections++; await new Promise(setImmediate); connected = true }, async close() {} },
      db: { collection: name => name === 'marketing_packages' ? marketing : {} }, collection: website,
    }),
  })
  const responses = await Promise.all([api(call('/api/packages')), api(call('/api/marketing-packages'))])
  assert.deepEqual(responses.map(response => response.status), [200, 200])
  assert.equal(connections, 1)
})
