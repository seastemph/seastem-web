import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { CatalogError } from './packages-model.mjs'

export const adminEmail = 'seastemph@gmail.com'
const deriveKey = promisify(scrypt)
// OWASP's scrypt configuration: 32 MiB memory, three passes, per-password random salt.
const scryptOptions = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }
const passwordPrefix = 'scrypt$32768$8$3'
const dummyHash = `${passwordPrefix}$${'0'.repeat(32)}$${'0'.repeat(128)}`
const digest = value => createHash('sha256').update(value).digest('hex')
const invalidLogin = () => new CatalogError(401, 'invalid_login', 'The email or password is incorrect.')
const signedOut = () => new CatalogError(401, 'sign_in_required', 'Sign in to continue.')

export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex')
  const hash = await deriveKey(password, salt, 64, scryptOptions)
  return `${passwordPrefix}$${salt}$${hash.toString('hex')}`
}

export async function verifyPassword(password, encoded) {
  if (typeof password !== 'string' || password.length > 128) return false
  const valid = typeof encoded === 'string' && /^scrypt\$32768\$8\$3\$[a-f0-9]{32}\$[a-f0-9]{128}$/.test(encoded)
  const parts = (valid ? encoded : dummyHash).split('$')
  const actual = await deriveKey(password, parts[4], 64, scryptOptions)
  return timingSafeEqual(actual, Buffer.from(parts[5], 'hex')) && valid
}

export async function seedAdmin(store, password) {
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    throw new Error('Set ADMIN_INITIAL_PASSWORD to an initial password of 8–128 characters.')
  }
  await store.initialize()
  if (await store.getUser(adminEmail)) return false
  return store.insertUser({
    _id: adminEmail, email: adminEmail, role: 'admin', active: true,
    passwordHash: await hashPassword(password), passwordVersion: 1,
    mustChangePassword: true, createdAt: new Date(),
  })
}

function sameOrigin(request) {
  if (request.headers.get('origin') !== new URL(request.url).origin || request.headers.get('sec-fetch-site') === 'cross-site') {
    throw new CatalogError(403, 'invalid_origin', 'Reload this page and try again.')
  }
}

async function readAuthBody(request) {
  sameOrigin(request)
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new CatalogError(415, 'content_type', 'Send sign-in details as JSON.')
  }
  let size = 0
  const chunks = []
  for await (const chunk of request.body ?? []) {
    size += chunk.byteLength
    if (size > 4096) throw new CatalogError(413, 'too_large', 'The sign-in request is too large.')
    chunks.push(chunk)
  }
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw Error('invalid')
    return body
  } catch {
    throw new CatalogError(400, 'invalid_json', 'The sign-in details could not be read.')
  }
}

function userInfo(user) {
  return { email: user.email, mustChangePassword: user.mustChangePassword === true }
}

export function createAdminAuth({ store, now = () => Date.now(), secureCookies = true }) {
  const cookieName = secureCookies ? '__Host-seastem_admin' : 'seastem_admin'
  function cookie(token, seconds) {
    return `${cookieName}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${seconds}${secureCookies ? '; Secure' : ''}`
  }
  function tokenHash(request) {
    const cookies = (request.headers.get('cookie') || '').split(';').map(part => part.trim())
    const matching = cookies.filter(part => part.startsWith(`${cookieName}=`))
    if (matching.length !== 1) return null
    const token = matching[0].slice(cookieName.length + 1)
    return /^[a-f0-9]{64}$/.test(token) ? digest(token) : null
  }
  function reply(body, sessionCookie) {
    return Response.json(body, { headers: {
      'Cache-Control': 'no-store', ...(sessionCookie && { 'Set-Cookie': sessionCookie }),
    } })
  }
  async function authenticated(request) {
    const hash = tokenHash(request)
    if (!hash) throw signedOut()
    await store.initialize()
    const session = await store.getSession(hash)
    if (!session || !Number.isFinite(+session.expiresAt) || +session.expiresAt <= now()) throw signedOut()
    const user = await store.getUser(session.userId)
    if (!user || user._id !== adminEmail || user.email !== adminEmail || user.role !== 'admin' || user.active !== true ||
      !Number.isSafeInteger(user.passwordVersion) || user.passwordVersion !== session.passwordVersion) throw signedOut()
    return user
  }
  async function startSession(user) {
    const token = randomBytes(32).toString('hex')
    const seconds = user.mustChangePassword ? 15 * 60 : 8 * 60 * 60
    await store.createSession({
      _id: digest(token), userId: user._id, passwordVersion: user.passwordVersion,
      createdAt: new Date(now()), expiresAt: new Date(now() + seconds * 1000),
    })
    return cookie(token, seconds)
  }
  async function limit(key, max) {
    if (!await store.consumeAttempt(key, max, now())) {
      throw new CatalogError(429, 'too_many_attempts', 'Too many attempts. Please try again in 15 minutes.')
    }
  }
  return {
    async requireEditor(request) {
      if (!['GET', 'HEAD'].includes(request.method)) sameOrigin(request)
      const user = await authenticated(request)
      if (user.mustChangePassword) {
        throw new CatalogError(403, 'password_change_required', 'Choose a new password before editing packages.')
      }
      return userInfo(user)
    },
    async handle(request) {
      const action = new URL(request.url).pathname.replace(/\/$/, '').split('/').at(-1)
      if (!['session', 'login', 'logout', 'password'].includes(action)) {
        throw new CatalogError(404, 'not_found', 'Sign-in route not found.')
      }
      const method = action === 'session' ? 'GET' : 'POST'
      if (request.method !== method) {
        return Response.json({ code: 'method', error: 'Unsupported request method.' }, {
          status: 405, headers: { Allow: method, 'Cache-Control': 'no-store' },
        })
      }
      if (action === 'session') return reply({ user: userInfo(await authenticated(request)) })
      const body = await readAuthBody(request)
      if (action === 'logout') {
        const hash = tokenHash(request)
        if (hash) { await store.initialize(); await store.deleteSession(hash) }
        return reply({ ok: true }, cookie('', 0))
      }
      await store.initialize()
      if (action === 'login') {
        if (typeof body.email !== 'string' || body.email.length > 254 || typeof body.password !== 'string' ||
          !body.password.length || body.password.length > 128) throw invalidLogin()
        const email = body.email.trim().toLowerCase()
        // Netlify provides this trusted header; other forwarded headers are ignored.
        const client = secureCookies ? request.headers.get('x-nf-client-connection-ip') || 'unknown' : 'local'
        await limit(`ip:${digest(client)}`, 25)
        await limit(`login:${digest(email)}`, 5)
        const user = await store.getUser(email)
        const matches = await verifyPassword(body.password, user?.passwordHash)
        if (!matches || !user || user.email !== adminEmail || user._id !== adminEmail || user.active !== true || user.role !== 'admin') {
          throw invalidLogin()
        }
        const old = tokenHash(request)
        if (old) await store.deleteSession(old)
        return reply({ user: userInfo(user) }, await startSession(user))
      }
      const user = await authenticated(request)
      await limit(`password:${digest(user._id)}`, 5)
      if (typeof body.currentPassword !== 'string' || !await verifyPassword(body.currentPassword, user.passwordHash)) {
        throw new CatalogError(422, 'invalid_password', 'The current password is incorrect.')
      }
      if (typeof body.newPassword !== 'string' || body.newPassword.length < 12 || body.newPassword.length > 128 ||
        body.newPassword === body.currentPassword || /^(.)\1+$/.test(body.newPassword) || /^\d+$/.test(body.newPassword)) {
        throw new CatalogError(422, 'invalid_password', 'Choose a different password of 12–128 characters that is not only numbers or one repeated character.')
      }
      const updated = await store.changePassword(user._id, user.passwordVersion, await hashPassword(body.newPassword))
      if (!updated) throw signedOut()
      // passwordVersion immediately invalidates old sessions, including concurrent logins.
      await store.deleteUserSessions(user._id)
      const current = { ...user, mustChangePassword: false, passwordVersion: user.passwordVersion + 1 }
      return reply({ user: userInfo(current) }, await startSession(current))
    },
  }
}
