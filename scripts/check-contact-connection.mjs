import { loadEnv } from 'vite'
import { isWebhookConfigured } from '../server/contact-sheets.mjs'

// Read configuration only on the server; never log the URL, token or raw reply.
const { CONTACT_SHEETS_WEBHOOK_URL: configuredUrl } = loadEnv('development', process.cwd(), 'CONTACT_SHEETS_WEBHOOK_URL')
const reasons = {
  unauthorized: 'Deploy the updated Code.gs and check that its INQUIRY_WEBHOOK_TOKEN matches .env.',
  sheet_missing: 'The configured spreadsheet tab was not found.',
  sheet_headers: 'The sheet needs the expected headings in A1:G1, in the documented order.',
  sheets_service: 'Add the Google Sheets API service (identifier Sheets) to Apps Script, then redeploy.',
  sheet_access: 'Check that the Apps Script owner can access the sheet and has authorized the Sheets API.',
  sheet_busy: 'The sheet is busy. Try this check again shortly.',
  script_failed: 'Check Apps Script Executions for the failed configuration check.',
}

if (!isWebhookConfigured(configuredUrl)) {
  console.error('Setup incomplete: CONTACT_SHEETS_WEBHOOK_URL must contain the deployment URL ending in /exec/ followed by the 64-character token.')
  process.exitCode = 1
} else {
  const separator = configuredUrl.lastIndexOf('/')
  try {
    const response = await fetch(configuredUrl.slice(0, separator), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ webhook_token: configuredUrl.slice(separator + 1), form_name: 'configuration-check' }),
      redirect: 'follow',
      signal: AbortSignal.timeout(20000),
    })
    const receipt = await response.json().catch(() => null)
    if (response.ok && receipt?.ok === true && receipt.ready === true) {
      console.log('Connection verified: token accepted, sheet headers correct, and Sheets API accessible. No inquiry was added.')
    } else {
      const reason = response.status === 401 || response.status === 403
        ? 'Google denied deployment access. Check the active web app URL and its access settings.'
        : response.status === 404
          ? 'Google could not find the deployment. Check its active web app URL.'
          : Object.hasOwn(reasons, receipt?.error)
            ? reasons[receipt.error]
            : 'The receiver did not confirm readiness. Deploy the latest integrations/contact-inquiries/Code.gs.'
      console.error(`Connection not verified (HTTP ${response.status}). ${reason}`)
      process.exitCode = 1
    }
  } catch (error) {
    console.error(error?.name === 'TimeoutError'
      ? 'Connection check timed out. No inquiry was submitted.'
      : 'Could not reach Google. Check your network and retry. No inquiry was submitted.')
    process.exitCode = 1
  }
}
