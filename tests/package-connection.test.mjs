import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import { createPackageApi } from '../server/packages-api.mjs'
import { packageSeeds } from '../src/features/packages/catalog.js'

const env = { MONGODB_URI: 'mongodb://unused.invalid', MONGODB_DB: 'connection_tests' }
const email = 'seastemph@gmail.com'
const token = 'a'.repeat(64)
const tokenHash = createHash('sha256').update(token).digest('hex')
const [landing] = packageSeeds
const approvedAuth = { requireEditor: async () => ({ email }) }

function deferred() {
  let resolve, reject
  const promise = new Promise((yes, no) => { resolve = yes; reject = no })
  return { promise, resolve, reject }
}

function mongoError(name) {
  return Object.assign(new Error('Synthetic database failure'), { name })
}

function request(path, { signedIn = false, method = 'GET', body } = {}) {
  const headers = { ...(signedIn && { Cookie: `__Host-seastem_admin=${token}` }) }
  if (method !== 'GET') {
    headers.Origin = 'https://seastem.example'
    headers['Content-Type'] = 'application/json'
  }
  return new Request('https://seastem.example' + path, {
    method, headers, ...(body && { body: JSON.stringify(body) }),
  })
}

// Operations fail if invoked before the explicit connection completes. Hooks
// control failure and concurrency boundaries without contacting a real database.
function connectionFixture({ connect, close, hooks = {} } = {}) {
  const state = { connects: 0, closes: 0, connected: false, operations: [], started: deferred() }
  const documents = packageSeeds.map(draft => ({
    _id: draft.id, revision: 0, draft, published: draft.id === landing.id ? draft : null,
  }))
  async function operation(name, value, ...args) {
    assert.equal(state.connected, true, `Operation ${name} started before connecting`)
    state.operations.push(name)
    return hooks[name] ? await hooks[name](...args) : value
  }
  const catalog = {
    find: filter => ({ toArray: () => operation('catalog.read', filter.published ? [documents[0]] : documents) }),
    findOneAndUpdate: (filter, update) => operation('catalog.write', {
      ...documents.find(doc => doc._id === filter._id),
      ...update.$set, revision: filter.revision + 1,
    }, filter, update),
  }
  const users = {
    findOne: () => operation('users.read', {
      _id: email, email, role: 'admin', active: true, passwordVersion: 1, mustChangePassword: false,
    }),
  }
  const sessions = {
    createIndex: () => operation('sessions.index', 'test_index'),
    findOne: filter => operation('sessions.read', {
      _id: tokenHash, userId: email, passwordVersion: 1, expiresAt: new Date(Date.now() + 60_000),
    }, filter),
  }
  const attempts = { createIndex: () => operation('attempts.index', 'test_index') }
  const collections = {
    website_packages: catalog, admin_users: users, admin_sessions: sessions, admin_login_attempts: attempts,
  }
  const connection = {
    client: {
      async connect() {
        state.connects++
        state.started.resolve()
        await connect?.()
        state.connected = true
      },
      async close() { state.closes++; await close?.() },
    },
    db: { collection: name => collections[name] },
    collection: catalog,
  }
  return { connection, state }
}

function factoryFor(...fixtures) {
  let calls = 0
  return {
    connect() {
      assert.ok(calls < fixtures.length, 'Unexpected additional connection attempt')
      return fixtures[calls++].connection
    },
    calls: () => calls,
  }
}

test('concurrent public and authenticated requests share one connection before any indexes or queries', async () => {
  const ready = deferred()
  const fixture = connectionFixture({ connect: () => ready.promise })
  const factory = factoryFor(fixture)
  const api = createPackageApi({ env, connect: factory.connect })
  const published = api(request('/api/packages'))
  const session = api(request('/api/admin/auth/session', { signedIn: true }))
  await fixture.state.started.promise
  await new Promise(setImmediate)
  assert.equal(fixture.state.connects, 1)
  assert.deepEqual(fixture.state.operations, [])
  ready.resolve()
  assert.equal((await published).status, 200)
  assert.equal((await session).status, 200)
  assert.equal(factory.calls(), 1)
  assert.equal(fixture.state.closes, 0)
  assert.ok(fixture.state.operations.includes('sessions.index'))
  assert.ok(fixture.state.operations.includes('catalog.read'))
})

test('failed first connection preserves its original error, retires once, and later reconnects', async t => {
  const errors = []
  t.mock.method(console, 'error', (...args) => errors.push(args))
  const ready = deferred()
  const failed = connectionFixture({ connect: () => ready.promise })
  const healthy = connectionFixture()
  const factory = factoryFor(failed, healthy)
  const api = createPackageApi({ env, connect: factory.connect })
  const publicRequest = api(request('/api/packages'))
  const authRequest = api(request('/api/admin/auth/session', { signedIn: true }))
  await failed.state.started.promise
  await new Promise(setImmediate)
  ready.reject(mongoError('MongoServerSelectionError'))
  assert.equal((await publicRequest).status, 503)
  assert.equal((await authRequest).status, 503)
  assert.deepEqual(failed.state.operations, [])
  assert.equal(failed.state.closes, 1)
  assert.equal(factory.calls(), 1, 'A failed request must not retry automatically')
  assert.match(JSON.stringify(errors), /MongoServerSelectionError/)
  assert.doesNotMatch(JSON.stringify(errors), /MongoTopologyClosedError/)
  assert.equal((await api(request('/api/packages'))).status, 200)
  assert.equal((await api(request('/api/admin/auth/session', { signedIn: true }))).status, 200)
  assert.equal(factory.calls(), 2)
  assert.equal(healthy.state.connects, 1)
})

test('a cleanup failure cannot replace the original connection error', async t => {
  const errors = []
  t.mock.method(console, 'error', (...args) => errors.push(args))
  const fixture = connectionFixture({
    connect: () => { throw mongoError('MongoServerSelectionError') },
    close: () => { throw mongoError('CleanupError') },
  })
  const api = createPackageApi({ env, connect: factoryFor(fixture).connect })
  assert.equal((await api(request('/api/packages'))).status, 503)
  assert.match(JSON.stringify(errors), /MongoServerSelectionError/)
  assert.equal(fixture.state.closes, 1)
})

test('signed-out session and protected catalog requests need no database connection', async () => {
  const fixture = connectionFixture({ connect: () => { throw new Error('Database must not be needed') } })
  const api = createPackageApi({ env, connect: factoryFor(fixture).connect })
  for (const path of ['/api/admin/auth/session', '/api/admin/packages', '/api/admin/marketing-packages']) {
    const response = await api(request(path))
    assert.equal(response.status, 401)
    assert.equal((await response.json()).code, 'sign_in_required')
  }
  assert.equal(fixture.state.connects, 0)
  assert.deepEqual(fixture.state.operations, [])
})

test('a closed warm connection is replaced for both catalog and authentication stores', async t => {
  t.mock.method(console, 'error', () => {})
  const old = connectionFixture({ hooks: {
    'catalog.read': () => { throw mongoError('MongoTopologyClosedError') },
  } })
  const healthy = connectionFixture()
  const factory = factoryFor(old, healthy)
  const api = createPackageApi({ env, connect: factory.connect })
  assert.equal((await api(request('/api/admin/auth/session', { signedIn: true }))).status, 200)
  assert.equal((await api(request('/api/packages'))).status, 503)
  assert.equal(old.state.closes, 1)
  assert.equal((await api(request('/api/packages'))).status, 200)
  assert.equal((await api(request('/api/admin/auth/session', { signedIn: true }))).status, 200)
  assert.ok(healthy.state.operations.includes('sessions.index'))
  assert.ok(healthy.state.operations.includes('users.read'))
  assert.equal(factory.calls(), 2)
})

test('a failed mutation is returned without replay, while a later request can recover', async t => {
  t.mock.method(console, 'error', () => {})
  const old = connectionFixture({ hooks: {
    'catalog.write': () => { throw mongoError('MongoNotConnectedError') },
  } })
  const healthy = connectionFixture()
  const factory = factoryFor(old, healthy)
  const api = createPackageApi({ env, connect: factory.connect, auth: approvedAuth })
  const save = () => request('/api/admin/packages/landing-page', {
    method: 'PUT', body: { revision: 0, draft: landing },
  })
  assert.equal((await api(save())).status, 503)
  assert.equal(factory.calls(), 1)
  assert.deepEqual(old.state.operations, ['catalog.write'])
  assert.equal((await api(save())).status, 200)
  assert.deepEqual(healthy.state.operations, ['catalog.write'])
  assert.equal(factory.calls(), 2)
})

test('an ordinary database operation error does not discard a usable connection', async t => {
  t.mock.method(console, 'error', () => {})
  let fail = true
  const fixture = connectionFixture({ hooks: {
    'catalog.read': () => {
      if (fail) throw Object.assign(mongoError('MongoServerError'), { code: 13 })
      return [{ _id: landing.id, published: landing }]
    },
  } })
  const factory = factoryFor(fixture)
  const api = createPackageApi({ env, connect: factory.connect })
  assert.equal((await api(request('/api/packages'))).status, 503)
  fail = false
  assert.equal((await api(request('/api/packages'))).status, 200)
  assert.equal(factory.calls(), 1)
  assert.equal(fixture.state.connects, 1)
  assert.equal(fixture.state.closes, 0)
})

test('a late failure from an old connection cannot discard a healthy replacement', async t => {
  t.mock.method(console, 'error', () => {})
  const first = deferred()
  const second = deferred()
  const bothReading = deferred()
  let reads = 0
  const old = connectionFixture({ hooks: {
    'catalog.read': () => {
      if (++reads === 1) return first.promise
      bothReading.resolve()
      return second.promise
    },
  } })
  const healthy = connectionFixture()
  const factory = factoryFor(old, healthy)
  const api = createPackageApi({ env, connect: factory.connect })
  const earlier = api(request('/api/packages'))
  const later = api(request('/api/packages'))
  await bothReading.promise
  first.reject(mongoError('MongoTopologyClosedError'))
  assert.equal((await earlier).status, 503)
  assert.equal((await api(request('/api/packages'))).status, 200)
  second.reject(mongoError('MongoTopologyClosedError'))
  assert.equal((await later).status, 503)
  assert.equal((await api(request('/api/packages'))).status, 200)
  assert.equal(factory.calls(), 2)
  assert.equal(old.state.closes, 1)
  assert.equal(healthy.state.closes, 0)
})
