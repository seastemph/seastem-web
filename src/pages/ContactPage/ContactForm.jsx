import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import styles from './ContactForm.module.css'

const feedback = {
  sent: 'Thank you. Your message has been sent to Seastem.',
  failed: 'Your message couldn’t be sent. Please try again. Your details are still here.',
  unconfirmed: 'Delivery hasn’t been confirmed. Please try again. Your details are still here.',
  localSetup: 'Check CONTACT_SHEETS_WEBHOOK_URL in .env. The URL must end with /exec/ followed by your Apps Script token. Restart the dev server and try again.',
  unavailable: 'Sending is unavailable on this version of the site. Your details are still here.',
}

// Setup details are only shown when using Vite's local submission handler.
const localErrors = import.meta.env.DEV ? {
  google_access: 'Google denied access to the web app. Check its deployment uses “Execute as me” and “Anyone” access.',
  google_deployment: 'Google could not find the web app. Copy its active deployment URL into CONTACT_SHEETS_WEBHOOK_URL and restart the dev server.',
  webhook_token: 'Apps Script rejected the token. Deploy the updated integrations/contact-inquiries/Code.gs and check its INQUIRY_WEBHOOK_TOKEN matches the token in .env.',
  script_rejected: 'Apps Script could not save the inquiry. Check Apps Script → Executions, the Sheets service, and the A1:G1 column headers.',
  unexpected_response: 'Google returned an unexpected response. Check that the latest Code.gs is deployed as a web app.',
  network: 'The server could not reach Google. Check the connection and retry. Your details are still here.',
  timeout: 'Google took too long to confirm delivery. Retry without changing the fields to reuse this inquiry’s ID.',
  upstream_busy: 'Google is temporarily unavailable. Please retry. Your details are still here.',
} : {}

export default function ContactForm() {
  const location = useLocation()
  const navigate = useNavigate()
  const quoteMessage = typeof location.state?.quoteMessage === 'string' ? location.state.quoteMessage : ''
  const messageRef = useRef(null)
  const [status, setStatus] = useState('idle')
  const inFlight = useRef(false)
  const inquiryId = useRef(null)
  const sending = status === 'sending'

  useEffect(() => {
    messageRef.current.value = quoteMessage
  }, [quoteMessage])

  async function handleSubmit(event) {
    event.preventDefault()
    if (inFlight.current) return

    const form = event.currentTarget
    const message = form.elements.namedItem('message')
    if (!message.value.trim()) {
      message.setCustomValidity('Please enter a message.')
      message.reportValidity()
      return
    }

    // Netlify adds this field to the static form when it enables submissions.
    const netlifyForm = document.querySelector('#contact-registration input[name="form-name"]')
    const local = import.meta.env.DEV && !netlifyForm
    if (!netlifyForm && !local) {
      setStatus('unavailable')
      return
    }

    const body = new URLSearchParams(new FormData(form))
    inFlight.current = true
    setStatus('sending')
    try {
      if (local) {
        inquiryId.current ??= crypto.randomUUID()
        body.set('inquiry-id', inquiryId.current)
      }
      const response = await fetch(local ? '/api/contact' : form.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
      })
      if (local) {
        if (response.status === 503) {
          setStatus('localSetup')
          return
        }
        const contentType = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
        const receipt = contentType === 'application/json' ? await response.json().catch(() => null) : null
        if (response.status !== 200 || receipt?.ok !== true || receipt.id !== inquiryId.current) {
          setStatus(Object.hasOwn(localErrors, receipt?.code) ? receipt.code : 'unconfirmed')
          return
        }
      } else if (!response.ok) {
        setStatus('failed')
        return
      }
      form.reset()
      if (quoteMessage && form.isConnected) {
        navigate(location.pathname + location.search + location.hash, {
          replace: true, state: null, preventScrollReset: true,
        })
      }
      inquiryId.current = null
      setStatus('sent')
    } catch {
      setStatus(local ? 'unconfirmed' : 'failed')
    } finally {
      inFlight.current = false
    }
  }

  return (
    <form
      id="contact-form"
      className={styles.form}
      name="contact"
      method="POST"
      action="/"
      aria-labelledby="contact-form-title"
      onSubmit={handleSubmit}
      onInput={() => {
        if (!inFlight.current) {
          inquiryId.current = null
          if (status !== 'idle') setStatus('idle')
        }
      }}
    >
      <input type="hidden" name="form-name" value="contact" />
      <div hidden>
        <label>Leave this field empty <input name="bot-field" autoComplete="off" tabIndex={-1} /></label>
      </div>
      <header className={styles.header}>
        <h2 id="contact-form-title">Ready to make waves?</h2>
        <p>Share your ideas, goals, or challenges, and let’s find the right direction to make waves together.</p>
      </header>
      <fieldset className={styles.fields} disabled={sending}>
        <label className={styles.field} htmlFor="contact-name">
          Full name
          <input id="contact-name" name="name" autoComplete="name" required pattern={'.*\\S.*'} />
        </label>
        <label className={styles.field} htmlFor="contact-email">
          Email address
          <input id="contact-email" name="email" type="email" autoComplete="email" required />
        </label>
        <div className={styles.pair}>
          <label className={styles.field} htmlFor="contact-business">
            <span>Business name <small>(optional)</small></span>
            <input id="contact-business" name="business" autoComplete="organization" />
          </label>
          <label className={styles.field} htmlFor="contact-phone">
            <span>Phone number <small>(optional)</small></span>
            <input id="contact-phone" name="phone" type="tel" autoComplete="tel" />
          </label>
        </div>
        <label className={styles.field} htmlFor="contact-message">
          How can we help?
          <textarea
            ref={messageRef}
            id="contact-message"
            name="message"
            rows={quoteMessage ? 8 : 4}
            required
            onInput={event => event.currentTarget.setCustomValidity('')}
          />
        </label>
        <button className={styles.submit} type="submit">
          {sending ? 'Sending…' : 'Send message'}
          <span aria-hidden="true">→</span>
        </button>
      </fieldset>
      <p className={styles.feedback} role="status">{feedback[status] || localErrors[status]}</p>
    </form>
  )
}
