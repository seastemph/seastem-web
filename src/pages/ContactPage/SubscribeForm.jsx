import { useState } from 'react'
import styles from './SubscribeForm.module.css'

const feedback = {
  sent: 'Thanks! Your signup request was received.',
  error: 'We couldn’t save your signup. Please try again.',
  unavailable: 'Signup is unavailable on this version of the site.',
}

export default function SubscribeForm() {
  const [status, setStatus] = useState('idle')
  const submitting = status === 'submitting'

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting) return

    // Netlify inserts this input when it activates the separate newsletter form.
    if (!document.querySelector('#newsletter-registration input[name="form-name"][value="newsletter"]')) {
      setStatus('unavailable')
      return
    }

    const form = event.currentTarget
    const body = new URLSearchParams(new FormData(form))
    setStatus('submitting')
    try {
      const response = await fetch(form.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
      })
      if (!response.ok) {
        setStatus('error')
        return
      }
      form.reset()
      setStatus('sent')
    } catch {
      setStatus('error')
    }
  }

  return (
    <form
      className={styles.form}
      name="newsletter"
      aria-label="Newsletter signup"
      method="POST"
      action="/"
      onSubmit={handleSubmit}
    >
      <input type="hidden" name="form-name" value="newsletter" />
      <div hidden>
        <label>Leave this field empty <input name="bot-field" autoComplete="off" tabIndex={-1} /></label>
      </div>
      <label className={styles.label} htmlFor="newsletter-email">Email address</label>
      <div className={styles.controls}>
        <input
          className={styles.email}
          id="newsletter-email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          required
          readOnly={submitting}
          onChange={() => setStatus('idle')}
        />
        <button className={styles.button} type="submit" disabled={submitting}>
          {submitting ? 'Sending…' : 'Subscribe'}
          <span aria-hidden="true">→</span>
        </button>
      </div>
      <p className={styles.feedback} role="status">{feedback[status]}</p>
    </form>
  )
}
