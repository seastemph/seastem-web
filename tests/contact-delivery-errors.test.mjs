import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import test from 'node:test'
import {
  ContactDeliveryError,
  contactDeliveryErrorCode,
  sendInquiryToSheet,
} from '../server/contact-sheets.mjs'
import { createLocalContactHandler } from '../server/local-contact.mjs'

const token = 'ab'.repeat(32)
const endpoint = 'https://script.google.com/macros/s/test-deployment/exec'
const url = `${endpoint}/${token}`
const inquiry = {
  id: '4c092ccb-87a2-40e9-a079-81d4d85db4c4',
  created_at: '2026-11-11T12:00:00Z',
  form_name: 'contact',
  data: { name: 'Sample visitor', email: 'visitor@example.test', message: 'Sample inquiry' },
}

function assertSafeFailure(error, code) {
  assert.ok(error instanceof ContactDeliveryError)
  assert.equal(error.code, code)
  const serialized = `${error.message} ${JSON.stringify(error)}`
  for (const privateValue of [url, endpoint, token, inquiry.data.name, inquiry.data.email, inquiry.data.message]) {
    assert.equal(serialized.includes(privateValue), false)
  }
  return true
}

test('deterministic Google and script rejections have safe codes and are not retried', async t => {
  const cases = [
    ['Google unauthenticated', () => new Response('private upstream content', { status: 401 }), 'google_access'],
    ['Google forbidden', () => new Response('private upstream content', { status: 403 }), 'google_access'],
    ['missing deployment', () => new Response('private upstream content', { status: 404 }), 'google_deployment'],
    ['token rejected', () => Response.json({ ok: false, error: 'unauthorized' }), 'webhook_token'],
    ['script rejected', () => Response.json({ ok: false, error: `${url} ${inquiry.data.message}` }), 'script_rejected'],
    ['other HTTP rejection', () => new Response('private upstream content', { status: 400 }), 'script_rejected'],
  ]
  for (const [name, respond, code] of cases) {
    await t.test(name, async child => {
      const fetch = child.mock.method(globalThis, 'fetch', async () => respond())
      await assert.rejects(sendInquiryToSheet(inquiry, url), error => assertSafeFailure(error, code))
      assert.equal(fetch.mock.callCount(), 1)
    })
  }
})

test('unconfirmed or transient delivery retries the same ID and returns a safe final cause', async t => {
  const cases = [
    ['HTML instead of receipt', () => new Response(`<html>${url} ${inquiry.data.name}</html>`), 'unexpected_response'],
    ['missing receipt', () => Response.json({ ok: true }), 'unexpected_response'],
    ['wrong receipt ID', () => Response.json({ ok: true, id: 'different-id' }), 'unexpected_response'],
    ['network failure', () => { throw new Error(`${url} ${inquiry.data.email}`) }, 'network'],
    ['timeout', () => { throw new DOMException(url, 'TimeoutError') }, 'timeout'],
    ['HTTP timeout', () => new Response(null, { status: 408 }), 'timeout'],
    ['rate limited', () => new Response(null, { status: 429 }), 'upstream_busy'],
    ['upstream failure', () => new Response(null, { status: 503 }), 'upstream_busy'],
  ]
  for (const [name, respond, code] of cases) {
    await t.test(name, async child => {
      const deliveries = []
      child.mock.method(globalThis, 'fetch', async (target, init) => {
        assert.equal(target, endpoint, 'send to bare /exec, never the token-bearing URL')
        assert.equal(init.redirect, 'follow')
        deliveries.push(JSON.parse(init.body))
        return respond()
      })
      await assert.rejects(sendInquiryToSheet(inquiry, url), error => assertSafeFailure(error, code))
      assert.equal(deliveries.length, 2)
      assert.deepEqual(deliveries[0], deliveries[1])
      assert.equal(deliveries[0].id, inquiry.id)
      assert.equal(deliveries[0].webhook_token, token)
    })
  }
})

test('a successful retry requires acknowledgement of the exact inquiry', async t => {
  let attempts = 0
  t.mock.method(globalThis, 'fetch', async () => {
    attempts += 1
    return attempts === 1
      ? Response.json({ ok: true, id: 'wrong-id' })
      : Response.json({ ok: true, id: inquiry.id })
  })
  await sendInquiryToSheet(inquiry, url)
  assert.equal(attempts, 2)
})

async function localFailure(error) {
  const form = new URLSearchParams({
    'form-name': 'contact', 'inquiry-id': inquiry.id, ...inquiry.data,
  }).toString()
  const req = Readable.from([Buffer.from(form)])
  req.url = '/api/contact'
  req.method = 'POST'
  req.socket = { remoteAddress: '127.0.0.1' }
  req.headers = {
    host: 'localhost:5173', origin: 'http://localhost:5173',
    'content-type': 'application/x-www-form-urlencoded',
  }
  let status
  let body
  const res = {
    writeHead(value) { status = value },
    end(value) { body = JSON.parse(value) },
  }
  await createLocalContactHandler(url, async () => { throw error })(req, res, () => assert.fail('Unexpected next'))
  return { status, body }
}

test('local failures expose only allowlisted codes, never upstream errors or visitor data', async () => {
  assert.deepEqual(await localFailure(new ContactDeliveryError('webhook_token')), {
    status: 502, body: { ok: false, code: 'webhook_token' },
  })
  const unknown = new Error(`${url} ${inquiry.data.email}`)
  unknown.code = url
  assert.deepEqual(await localFailure(unknown), {
    status: 502, body: { ok: false, code: 'delivery_failed' },
  })
  const altered = new ContactDeliveryError('network')
  altered.code = url
  assert.equal(contactDeliveryErrorCode(altered), 'delivery_failed')
  assertSafeFailure(new ContactDeliveryError(url), 'delivery_failed')
})
