import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import { createAdminAuth, hashPassword, seedAdmin, verifyPassword } from '../server/admin-auth.mjs'
import { CatalogError } from '../server/packages-model.mjs'

const email = 'seastemph@gmail.com'
const password = 'Fixture-password-42'
const nextPassword = 'A-different-password-73'
const initialHash = await hashPassword(password)
const origin = 'https://seastem.example'

function memoryStore(user) {
  const users = new Map(user ? [[user._id, structuredClone(user)]] : [])
  const sessions = new Map()
  const attempts = new Map()
  return {
    users, sessions, attempts,
    async initialize() {},
    async getUser(id) { return structuredClone(users.get(id) ?? null) },
    async insertUser(value) {
      if (users.has(value._id)) return false
      users.set(value._id, structuredClone(value))
      return true
    },
    async createSession(value) { sessions.set(value._id, structuredClone(value)) },
    async getSession(id) { return structuredClone(sessions.get(id) ?? null) },
    async deleteSession(id) { sessions.delete(id) },
    async deleteUserSessions(id) {
      for (const [key, value] of sessions) if (value.userId === id) sessions.delete(key)
    },
    async changePassword(id, version, passwordHash) {
      const value = users.get(id)
      if (!value || value.passwordVersion !== version) return false
      users.set(id, { ...value, passwordHash, passwordVersion: version + 1, mustChangePassword: false })
      return true
    },
    async consumeAttempt(key, limit, now) {
      const bucket = `${key}:${Math.floor(now / (15 * 60 * 1000))}`
      const count = (attempts.get(bucket) || 0) + 1
      attempts.set(bucket, count)
      return count <= limit
    },
  }
}

function fixture({ mustChangePassword = false, secureCookies = true, user = true } = {}) {
  const store = memoryStore(user ? {
    _id: email, email, role: 'admin', active: true, passwordHash: initialHash,
    passwordVersion: 1, mustChangePassword,
  } : null)
  let time = Date.now()
  const auth = createAdminAuth({ store, now: () => time, secureCookies })
  return { store, auth, advance(ms) { time += ms } }
}

function request(action, { method = 'POST', body = {}, cookie, headers = {} } = {}) {
  return new Request(`${origin}/api/admin/auth/${action}`, {
    method,
    headers: {
      ...(method !== 'GET' && { Origin: origin, 'Content-Type': 'application/json' }),
      ...(cookie && { Cookie: cookie }),
      ...headers,
    },
    ...(method !== 'GET' && { body: JSON.stringify(body) }),
  })
}

async function response(auth, action, options) {
  try { return await auth.handle(request(action, options)) }
  catch (error) {
    if (!(error instanceof CatalogError)) throw error
    return Response.json({ code: error.code, error: error.message }, { status: error.status })
  }
}

const sessionCookie = result => result.headers.get('set-cookie')?.split(';')[0]
const login = (auth, options = {}) => response(auth, 'login', { body: { email, password }, ...options })

test('password hashing uses a fresh salt, verifies exact passwords, and fails safely on malformed hashes', async () => {
  const otherHash = await hashPassword(password)
  assert.notEqual(initialHash, password)
  assert.notEqual(initialHash, otherHash)
  assert.equal(await verifyPassword(password, initialHash), true)
  assert.equal(await verifyPassword(password + ' ', initialHash), false)
  assert.equal(await verifyPassword('wrong-password', initialHash), false)
  assert.equal(await verifyPassword(password, 'malformed'), false)
})

test('seeding creates a hashed bootstrap account once and never overwrites a later password', async () => {
  const store = memoryStore()
  await seedAdmin(store, password)
  const first = structuredClone(store.users.get(email))
  assert.equal(first.email, email)
  assert.equal(first.mustChangePassword, true)
  assert.equal(await verifyPassword(password, first.passwordHash), true)
  assert.equal(JSON.stringify(first).includes(password), false)
  await seedAdmin(store, nextPassword)
  assert.deepEqual(store.users.get(email), first)
  const blank = memoryStore()
  await assert.rejects(() => seedAdmin(blank, ''))
  assert.equal(blank.users.size, 0)
})

test('login creates an opaque HttpOnly session; the database contains its hash and no plaintext credential', async () => {
  const { auth, store } = fixture()
  const result = await login(auth)
  assert.equal(result.status, 200)
  const value = await result.json()
  assert.deepEqual(value, { user: { email, mustChangePassword: false } })
  const setCookie = result.headers.get('set-cookie')
  assert.match(setCookie, /^__Host-seastem_admin=[a-f0-9]{64};/)
  assert.match(setCookie, /HttpOnly/i)
  assert.match(setCookie, /Secure/i)
  assert.match(setCookie, /SameSite=Strict/i)
  assert.match(setCookie, /Path=\//i)
  assert.doesNotMatch(setCookie, /Domain=/i)
  const cookie = sessionCookie(result)
  const token = cookie.split('=')[1]
  const storedHash = createHash('sha256').update(token).digest('hex')
  assert.equal(store.sessions.has(token), false)
  assert.equal(store.sessions.has(storedHash), true)
  assert.equal(JSON.stringify([...store.sessions.values()]).includes(token), false)
  assert.equal(JSON.stringify(value).includes(password), false)
  const restored = await response(auth, 'session', { method: 'GET', cookie })
  assert.equal(restored.status, 200)
  assert.deepEqual(await restored.json(), value)
  await auth.requireEditor(request('session', { method: 'GET', cookie }))
})

test('development sessions use the local cookie name while production refuses the local cookie', async () => {
  const local = fixture({ secureCookies: false })
  const result = await login(local.auth)
  assert.match(result.headers.get('set-cookie'), /^seastem_admin=/)
  assert.doesNotMatch(result.headers.get('set-cookie'), /;\s*Secure/i)
  const productionAuth = createAdminAuth({ store: local.store, secureCookies: true })
  assert.equal((await response(productionAuth, 'session', { method: 'GET', cookie: sessionCookie(result) })).status, 401)
})

test('unknown, disabled, and wrong-password accounts cannot authenticate and no missing account is auto-created', async () => {
  let genericError
  for (const kind of ['unknown', 'disabled', 'wrong-password']) {
    const { auth, store } = fixture({ user: kind !== 'unknown' })
    if (kind === 'disabled') store.users.get(email).active = false
    const result = await login(auth, { body: { email, password: kind === 'wrong-password' ? 'incorrect' : password } })
    assert.equal(result.status, 401, kind)
    assert.equal(result.headers.has('set-cookie'), false)
    const error = await result.json()
    genericError ??= error
    assert.deepEqual(error, genericError, 'Login errors must not disclose whether the account exists')
    assert.equal(store.sessions.size, 0)
    if (kind === 'unknown') assert.equal(store.users.size, 0)
  }
})

test('login rejects object credentials and cross-origin or non-JSON writes before creating a session', async () => {
  const { auth, store } = fixture()
  for (const options of [
    { body: { email: { $ne: null }, password } },
    { body: { email, password: { $ne: null } } },
    { headers: { Origin: 'https://other.example' } },
    { headers: { Origin: 'null' } },
    { headers: { 'Content-Type': 'text/plain' } },
  ]) {
    const result = await login(auth, options)
    assert.ok(result.status >= 400 && result.status < 500)
    assert.equal(result.headers.has('set-cookie'), false)
  }
  const missingOrigin = request('login', { body: { email, password } })
  missingOrigin.headers.delete('origin')
  await assert.rejects(() => auth.handle(missingOrigin), { status: 403 })
  assert.equal(store.sessions.size, 0)
})

test('Google bearer tokens and changed password versions cannot authorize package access', async () => {
  const { auth, store } = fixture()
  const bearerRequest = request('session', { method: 'GET', headers: { Authorization: 'Bearer former-google-id-token' } })
  await assert.rejects(() => auth.requireEditor(bearerRequest), { status: 401 })
  const cookie = sessionCookie(await login(auth))
  store.users.get(email).passwordVersion += 1
  await assert.rejects(() => auth.requireEditor(request('session', { method: 'GET', cookie })), { status: 401 })
})

test('authenticated package mutations also enforce same-origin request protection', async () => {
  const { auth } = fixture()
  const cookie = sessionCookie(await login(auth))
  const mutation = new Request(`${origin}/api/admin/packages/landing-page`, {
    method: 'PUT', headers: { Cookie: cookie, Origin: 'https://other.example', 'Content-Type': 'application/json' },
    body: '{}',
  })
  await assert.rejects(() => auth.requireEditor(mutation), { status: 403 })
})

test('oversized authentication bodies are rejected before credential verification', async () => {
  const { auth, store } = fixture()
  const result = await login(auth, { body: { email, password: 'x'.repeat(5000) } })
  assert.equal(result.status, 413)
  assert.equal(store.sessions.size, 0)
})

test('bootstrap access requires changing the password and expires after fifteen minutes even before TTL cleanup', async () => {
  const { auth, store, advance } = fixture({ mustChangePassword: true })
  const result = await login(auth)
  assert.equal(result.status, 200)
  assert.deepEqual(await result.json(), { user: { email, mustChangePassword: true } })
  const cookie = sessionCookie(result)
  await assert.rejects(() => auth.requireEditor(request('session', { method: 'GET', cookie })), { status: 403, code: 'password_change_required' })
  advance(15 * 60 * 1000 + 1)
  assert.ok(store.sessions.size > 0, 'TTL cleanup intentionally has not run')
  assert.equal((await response(auth, 'session', { method: 'GET', cookie })).status, 401)
})

test('normal sessions expire after eight hours, and disabling the account revokes existing access', async () => {
  const { auth, advance } = fixture()
  const cookie = sessionCookie(await login(auth))
  advance(8 * 60 * 60 * 1000 + 1)
  assert.equal((await response(auth, 'session', { method: 'GET', cookie })).status, 401)
  const disabled = fixture()
  const disabledCookie = sessionCookie(await login(disabled.auth))
  disabled.store.users.get(email).active = false
  assert.equal((await response(disabled.auth, 'session', { method: 'GET', cookie: disabledCookie })).status, 401)
  assert.equal((await response(auth, 'session', { method: 'GET', cookie: '__Host-seastem_admin=invalid' })).status, 401)
})

test('password change verifies the current password, requires a stronger replacement, rotates sessions and unlocks editing', async () => {
  const { auth, store } = fixture({ mustChangePassword: true })
  const cookie = sessionCookie(await login(auth))
  const secondCookie = sessionCookie(await login(auth))
  const wrong = await response(auth, 'password', { cookie, body: { currentPassword: 'wrong', newPassword: nextPassword } })
  assert.equal(wrong.status, 422)
  const weak = await response(auth, 'password', { cookie, body: { currentPassword: password, newPassword: 'short' } })
  assert.equal(weak.status, 422)
  for (const newPassword of ['0123456789012345', 'a'.repeat(20)]) {
    const rejected = await response(auth, 'password', { cookie, body: { currentPassword: password, newPassword } })
    assert.equal(rejected.status, 422)
  }
  const changed = await response(auth, 'password', { cookie, body: { currentPassword: password, newPassword: nextPassword } })
  assert.equal(changed.status, 200)
  assert.deepEqual(await changed.json(), { user: { email, mustChangePassword: false } })
  const newCookie = sessionCookie(changed)
  assert.notEqual(newCookie, cookie)
  assert.equal((await response(auth, 'session', { method: 'GET', cookie })).status, 401)
  assert.equal((await response(auth, 'session', { method: 'GET', cookie: secondCookie })).status, 401)
  await auth.requireEditor(request('session', { method: 'GET', cookie: newCookie }))
  assert.equal(await verifyPassword(nextPassword, store.users.get(email).passwordHash), true)
  assert.equal(await verifyPassword(password, store.users.get(email).passwordHash), false)
})

test('logout removes the server session; cross-origin logout and password changes cannot alter it', async () => {
  const { auth } = fixture()
  const cookie = sessionCookie(await login(auth))
  for (const action of ['logout', 'password']) {
    const blocked = await response(auth, action, {
      cookie, headers: { Origin: 'https://other.example' },
      body: { currentPassword: password, newPassword: nextPassword },
    })
    assert.equal(blocked.status, 403)
  }
  assert.equal((await response(auth, 'session', { method: 'GET', cookie })).status, 200)
  const loggedOut = await response(auth, 'logout', { cookie })
  assert.equal(loggedOut.status, 200)
  assert.match(loggedOut.headers.get('set-cookie'), /Max-Age=0/i)
  assert.equal((await response(auth, 'session', { method: 'GET', cookie })).status, 401)
})

test('failed logins are throttled across handler instances and become available after the window expires', async () => {
  const { auth, store, advance } = fixture()
  for (let i = 0; i < 5; i++) {
    assert.equal((await login(auth, { body: { email: i % 2 ? email.toUpperCase() : ` ${email} `, password: 'incorrect' } })).status, 401)
  }
  const anotherInstance = createAdminAuth({ store, secureCookies: true })
  assert.equal((await login(anotherInstance)).status, 429)
  advance(16 * 60 * 1000)
  assert.equal((await login(auth)).status, 200)
})

test('changing email addresses or spoofing forwarded headers cannot bypass the client attempt limit', async () => {
  const { auth } = fixture()
  for (let i = 0; i < 26; i++) {
    const result = await login(auth, {
      body: { email: `unlisted-${i}@example.com`, password: 'wrong-password' },
      headers: { 'x-forwarded-for': `192.0.2.${i + 1}`, 'x-real-ip': `192.0.2.${i + 1}` },
    })
    assert.equal(result.status, i < 25 ? 401 : 429)
  }
})
