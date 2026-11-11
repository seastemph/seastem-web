import assert from 'node:assert/strict'
import test from 'node:test'
import handleContactSubmission from '../netlify/functions/submission-created.mjs'

const url = 'https://script.google.com/macros/s/test-deployment/exec/' + 'ab'.repeat(32)
const submission = {
  id: '4c092ccb-87a2-40e9-a079-81d4d85db4c4',
  created_at: '2026-11-10T12:30:00Z',
  form_name: 'contact',
  data: {
    name: 'Sample contact',
    email: 'sample@example.test',
    message: '=1+1\nA multiline inquiry.',
    ip: '192.0.2.1',
    user_agent: 'example',
  },
}

function setWebhook(t, value) {
  const previous = process.env.CONTACT_SHEETS_WEBHOOK_URL
  if (value === undefined) delete process.env.CONTACT_SHEETS_WEBHOOK_URL
  else process.env.CONTACT_SHEETS_WEBHOOK_URL = value
  t.after(() => {
    if (previous === undefined) delete process.env.CONTACT_SHEETS_WEBHOOK_URL
    else process.env.CONTACT_SHEETS_WEBHOOK_URL = previous
  })
}

function event(payload = submission) {
  return new Request('https://example.test/.netlify/functions/submission-created', {
    method: 'POST', body: JSON.stringify({ payload }),
  })
}

test('only the verified inquiry fields are forwarded; an uncertain delivery retains its ID on retry', async t => {
  setWebhook(t, url)
  const deliveries = []
  t.mock.method(globalThis, 'fetch', async (endpoint, init) => {
    assert.equal(endpoint, url.slice(0, url.lastIndexOf('/')))
    assert.equal(init.method, 'POST')
    assert.equal(init.redirect, 'follow')
    deliveries.push(JSON.parse(init.body))
    if (deliveries.length === 1) throw new Error('Connection reset after write')
    return Response.json({ ok: true, id: submission.id })
  })
  assert.equal((await handleContactSubmission(event())).status, 204)
  const expected = {
    webhook_token: 'ab'.repeat(32),
    id: submission.id, created_at: submission.created_at, form_name: 'contact',
    data: { name: submission.data.name, email: submission.data.email, phone: '', business: '', message: submission.data.message },
  }
  assert.deepEqual(deliveries, [expected, expected])
})

test('newsletter events are ignored even if the Sheets integration has not been configured', async t => {
  setWebhook(t, undefined)
  const send = t.mock.method(globalThis, 'fetch', () => assert.fail('Unexpected request'))
  assert.equal((await handleContactSubmission(event({ form_name: 'newsletter', data: {} }))).status, 204)
  assert.equal(send.mock.callCount(), 0)
})

test('a response must acknowledge the exact submission ID', async t => {
  setWebhook(t, url)
  const send = t.mock.method(globalThis, 'fetch', async () => Response.json({ ok: true, id: 'a-different-id' }))
  await assert.rejects(handleContactSubmission(event()), /not acknowledged/)
  assert.equal(send.mock.callCount(), 2)
})

test('an untrusted webhook URL is rejected before any visitor information is sent', async t => {
  setWebhook(t, 'https://example.test/exec/' + 'ab'.repeat(32))
  const send = t.mock.method(globalThis, 'fetch', () => assert.fail('Unexpected request'))
  await assert.rejects(handleContactSubmission(event()), /Configure CONTACT_SHEETS_WEBHOOK_URL/)
  assert.equal(send.mock.callCount(), 0)
})
