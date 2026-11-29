import assert from 'node:assert/strict'
import test from 'node:test'
import { createPackageApi } from '../server/packages-api.mjs'
import { mongoCatalog } from '../server/packages-store.mjs'
import { CatalogError, readPackage } from '../server/packages-model.mjs'
import { packageSeeds } from '../src/features/packages/catalog.js'

const [landing, business] = packageSeeds
const env = {}
const approvedAuth = { requireEditor: async () => ({ email: 'seastemph@gmail.com' }) }

function call(path, method = 'GET', payload, credential) {
  const headers = {}
  if (credential) headers.Cookie = `seastem_admin=${credential}`
  if (method !== 'GET') headers.Origin = 'http://localhost'
  if (payload) headers['Content-Type'] = 'application/json'
  return new Request('http://localhost' + path, { method, headers, body: payload && JSON.stringify(payload) })
}

test('public route only reads published data, even when called with an admin credential', async () => {
  const store = { listPublished: async () => [landing] }
  const auth = { requireEditor: () => { throw new Error('Public data must not require editor access') } }
  const response = await createPackageApi({ env, store, auth })(call('/api/packages', 'GET', null, 'token'))
  assert.deepEqual(await response.json(), { packages: [landing] })
  assert.equal(response.headers.get('cache-control'), 'no-store')
})

test('only the local preview can return the example when MongoDB is unconfigured', async () => {
  const local = createPackageApi({ env: {}, localPreview: [landing] })
  const production = createPackageApi({ env: {} })
  assert.equal((await local(call('/api/packages'))).status, 200)
  assert.equal((await production(call('/api/packages'))).status, 503)
})

test('every admin read, save, and publication checks its cookie session before accessing storage', async () => {
  const seen = []
  const auth = { requireEditor(request) {
    seen.push(new URL(request.url).pathname)
    const cookie = request.headers.get('cookie')
    const status = cookie === 'seastem_admin=bootstrap' ? 403 : 401
    throw new CatalogError(status, status === 403 ? 'password_change_required' : 'sign_in_required', 'Access denied.')
  } }
  const api = createPackageApi({ env, store: {}, auth })
  const routes = [['/api/admin/packages', 'GET'], ['/api/admin/packages/landing-page', 'PUT'], ['/api/admin/packages/landing-page/publish', 'POST']]
  for (const [path, method] of routes) {
    for (const [token, status] of [[null, 401], ['invalid', 401], ['expired', 401], ['bootstrap', 403]]) {
      assert.equal((await api(call(path, method, null, token))).status, status)
    }
  }
  assert.equal(seen.length, routes.length * 4)
  assert.deepEqual([...new Set(seen)], routes.map(([path]) => path))
})

test('drafts can omit rates and inclusions, publication validates them and rejects invalid references', () => {
  assert.deepEqual(readPackage(business, business.id, false), business)
  assert.throws(() => readPackage(business, business.id, true), { code: 'invalid_package' })
  assert.deepEqual(readPackage(landing, landing.id, true), landing)
  for (const change of [
    draft => { draft.tiers[0].prices.PHP = -1 },
    draft => { draft.tiers[0].prices.USD = 0.001 },
    draft => { draft.tiers[0].includedAddonIds.push('unlisted') },
    draft => { draft.tiers[0].inclusions = [] },
    draft => { draft.tiers[0].inclusions = ['   '] },
    draft => { draft.addons.push(draft.addons[0]) },
  ]) {
    const draft = structuredClone(landing)
    change(draft)
    assert.throws(() => readPackage(draft, draft.id, true), { code: 'invalid_package' })
  }
})

test('full inclusions can be saved and published without highlights, and legacy highlights are ignored', () => {
  const legacy = structuredClone(landing)
  legacy.tiers.forEach(tier => { tier.highlights = ['Old comparison summary'] })
  for (const publishing of [false, true]) {
    const current = readPackage(landing, landing.id, publishing)
    assert.ok(current.tiers.every(tier => !Object.hasOwn(tier, 'highlights')))
    assert.deepEqual(current, landing)
    assert.deepEqual(readPackage(legacy, legacy.id, publishing), landing)
  }
})

test('a draft save preserves the public snapshot, stale publish fails and current publish promotes atomically', async () => {
  let document = { _id: landing.id, draft: landing, published: landing, revision: 3 }
  const collection = {
    async findOneAndUpdate(filter, update, options) {
      assert.equal(options.returnDocument, 'after')
      assert.equal(filter._id, document._id)
      if (filter.revision !== document.revision) return null
      document = { ...document, ...update.$set, revision: document.revision + update.$inc.revision }
      return document
    },
  }
  const api = createPackageApi({ env, store: mongoCatalog(collection), auth: approvedAuth })
  const path = '/api/admin/packages/landing-page'
  const update = { ...landing, name: 'Revised name' }
  const save = await api(call(path, 'PUT', { revision: 3, draft: update }, 'test'))
  assert.equal(save.status, 200)
  assert.deepEqual((await save.json()).package, { id: landing.id, revision: 4, draft: update, published: landing })
  assert.equal((await api(call(path + '/publish', 'POST', { revision: 3, draft: landing }, 'test'))).status, 409)
  assert.equal((await api(call(path + '/publish', 'POST', { revision: 4, draft: update }, 'test'))).status, 200)
  assert.equal(document.revision, 5)
  assert.deepEqual(document.published, update)
})

test('limits writes to approved website types and requires a version number', async () => {
  const api = createPackageApi({ env, store: {}, auth: approvedAuth })
  assert.equal((await api(call('/api/admin/packages/e-commerce', 'PUT', { revision: 0, draft: landing }, 'test'))).status, 404)
  assert.equal((await api(call('/api/admin/packages/landing-page', 'PUT', { draft: landing }, 'test'))).status, 422)
})
