import { sendInquiryToSheet } from '../../server/contact-sheets.mjs'

// Netlify verifies the event signature before invoking this reserved function name.
export default async function handleContactSubmission(request) {
  if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } })
  const event = await request.json().catch(() => null)
  if (typeof event?.payload?.form_name !== 'string') throw new Error('Invalid Netlify form event.')
  const submission = event.payload
  if (submission.form_name === 'contact') {
    await sendInquiryToSheet(submission, process.env.CONTACT_SHEETS_WEBHOOK_URL)
  }
  return new Response(null, { status: 204 })
}
