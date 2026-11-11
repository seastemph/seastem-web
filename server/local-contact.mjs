import { isIPv4 } from 'node:net'
import { contactDeliveryErrorCode, isWebhookConfigured, sendInquiryToSheet } from './contact-sheets.mjs'

const maxBodyBytes = 64 * 1024
const inquiryIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function isLoopback(address = '') {
  const ip = address.toLowerCase().replace(/^\[|\]$/g, '')
  const ipv4 = ip.replace(/^::ffff:/, '')
  return ip === '::1' || (isIPv4(ipv4) && ipv4.startsWith('127.')) ||
    /^::ffff:7f[0-9a-f]{2}:[0-9a-f]{1,4}$/.test(ip)
}

function isLocalOrigin(req) {
  if (!isLoopback(req.socket.remoteAddress) || !req.headers.host) return false
  const protocol = req.socket.encrypted ? 'https:' : 'http:'
  try {
    const origin = new URL(protocol + '//' + req.headers.host)
    return (origin.hostname === 'localhost' || isLoopback(origin.hostname)) &&
      req.headers.origin === origin.origin
  } catch {
    return false
  }
}

function reply(res, status, body = { ok: false }) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(body))
}

async function readForm(req) {
  const chunks = []
  let bytes = 0
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length
    if (bytes > maxBodyBytes) {
      req.resume()
      return null
    }
    chunks.push(chunk)
  }
  return new URLSearchParams(Buffer.concat(chunks).toString('utf8'))
}

export function createLocalContactHandler(webhookUrl, send = sendInquiryToSheet) {
  return async function localContact(req, res, next) {
    if (req.url.split('?')[0] !== '/api/contact') return next()
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST')
      return reply(res, 405)
    }
    if (!isLocalOrigin(req)) return reply(res, 403)
    if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/x-www-form-urlencoded') {
      return reply(res, 415)
    }
    if (Number(req.headers['content-length']) > maxBodyBytes) return reply(res, 413)

    let form
    try {
      form = await readForm(req)
    } catch {
      return reply(res, 400)
    }
    if (!form) return reply(res, 413)
    const id = form.get('inquiry-id')
    if (form.get('form-name') !== 'contact' || form.get('bot-field') || !inquiryIdPattern.test(id)) {
      return reply(res, 400)
    }
    const data = {}
    for (const key of ['name', 'email', 'phone', 'business', 'message']) {
      data[key] = (form.get(key) ?? '').trim()
    }
    if (!data.name || !data.message || !/^[^\s@]+@[^\s@]+$/.test(data.email)) return reply(res, 400)
    if (!isWebhookConfigured(webhookUrl)) return reply(res, 503)

    try {
      await send({ id, form_name: 'contact', created_at: new Date().toISOString(), data }, webhookUrl)
      return reply(res, 200, { ok: true, id })
    } catch (error) {
      return reply(res, 502, { ok: false, code: contactDeliveryErrorCode(error) })
    }
  }
}
