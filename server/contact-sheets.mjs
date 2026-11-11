import { setTimeout as delay } from 'node:timers/promises'

const failureMessages = {
  google_access: 'Google denied access to the contact webhook.',
  google_deployment: 'The Google contact webhook deployment was not found.',
  webhook_token: 'The contact webhook token was rejected.',
  script_rejected: 'The Google script rejected the contact inquiry.',
  unexpected_response: 'The contact inquiry was not acknowledged by Google Sheets.',
  network: 'The connection to the contact webhook failed.',
  timeout: 'The contact webhook response timed out.',
  upstream_busy: 'The contact webhook is temporarily unavailable.',
  delivery_failed: 'Contact inquiry delivery could not be confirmed.',
}
const retryableCodes = new Set(['unexpected_response', 'network', 'timeout', 'upstream_busy'])

export class ContactDeliveryError extends Error {
  constructor(code) {
    const safeCode = Object.hasOwn(failureMessages, code) ? code : 'delivery_failed'
    super(failureMessages[safeCode])
    this.name = 'ContactDeliveryError'
    this.code = safeCode
  }
}

// Only fixed, locally defined codes may be returned to the development browser.
export function contactDeliveryErrorCode(error) {
  return error instanceof ContactDeliveryError && Object.hasOwn(failureMessages, error.code)
    ? error.code
    : 'delivery_failed'
}

function connectionFailure(error) {
  return new ContactDeliveryError(error?.name === 'TimeoutError' || error?.name === 'AbortError'
    ? 'timeout'
    : 'network')
}

export function isWebhookConfigured(url) {
  return typeof url === 'string' && /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec\/[0-9a-f]{64}$/.test(url)
}

function inquiryBody(submission) {
  const { id, created_at, data } = submission
  if (typeof id !== 'string' || !id.trim() || typeof created_at !== 'string' ||
      !Number.isFinite(Date.parse(created_at)) || !data) {
    throw new Error('The contact inquiry is missing its submission details.')
  }
  const { name, email, phone = '', business = '', message } = data
  if (![name, email, message].every(value => typeof value === 'string' && value.trim()) ||
      typeof phone !== 'string' || typeof business !== 'string') {
    throw new Error('The contact inquiry has invalid form fields.')
  }
  return { id, created_at, form_name: 'contact', data: { name, email, phone, business, message } }
}

async function deliver(url, body, id) {
  let response
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      redirect: 'follow', // Google serves the confirmation from googleusercontent.com.
      signal: AbortSignal.timeout(7500),
    })
  } catch (error) {
    throw connectionFailure(error)
  }
  if (response.status === 401 || response.status === 403) throw new ContactDeliveryError('google_access')
  if (response.status === 404) throw new ContactDeliveryError('google_deployment')
  if (response.status === 408) throw new ContactDeliveryError('timeout')
  if (response.status === 429 || response.status >= 500) throw new ContactDeliveryError('upstream_busy')
  if (!response.ok) throw new ContactDeliveryError('script_rejected')

  let receipt
  try {
    receipt = await response.json()
  } catch (error) {
    if (error instanceof SyntaxError) throw new ContactDeliveryError('unexpected_response')
    throw connectionFailure(error)
  }
  if (receipt?.ok === false) {
    throw new ContactDeliveryError(receipt.error === 'unauthorized' ? 'webhook_token' : 'script_rejected')
  }
  if (receipt?.ok !== true || receipt.id !== id) throw new ContactDeliveryError('unexpected_response')
}

export async function sendInquiryToSheet(submission, url) {
  if (!isWebhookConfigured(url)) throw new Error('Configure CONTACT_SHEETS_WEBHOOK_URL on the server.')
  // Keep the private configuration format, but Google must receive the bare /exec endpoint.
  const endpoint = url.slice(0, url.lastIndexOf('/'))
  const token = url.slice(-64)
  const body = JSON.stringify({ webhook_token: token, ...inquiryBody(submission) })
  try {
    await deliver(endpoint, body, submission.id)
    return
  } catch (error) {
    if (!retryableCodes.has(contactDeliveryErrorCode(error))) throw error
  }

  // A response can be lost after the sheet has been written. Retries must reuse the ID.
  await delay(350)
  await deliver(endpoint, body, submission.id)
}
