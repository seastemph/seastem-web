import { useRef, useState } from 'react'
import styles from './AdminPage.module.css'

export default function PasswordSignIn({ onSignIn, busy }) {
  const submitting = useRef(false)
  const [visible, setVisible] = useState(false)

  async function submit(event) {
    event.preventDefault()
    if (busy || submitting.current) return
    submitting.current = true
    const form = event.currentTarget
    const fields = new FormData(form)
    try {
      await onSignIn({ email: fields.get('email').trim(), password: fields.get('password') })
    } finally {
      form.elements.password.value = ''
      setVisible(false)
      submitting.current = false
    }
  }

  return (
    <form className={styles.authForm} onSubmit={submit} aria-busy={busy}>
      <label className={styles.field}>
        Email address
        <input type="email" name="email" autoComplete="username" required maxLength={254} readOnly={busy} />
      </label>
      <label className={styles.field}>
        Password
        <input type={visible ? 'text' : 'password'} name="password" autoComplete="current-password" required maxLength={128} readOnly={busy} />
      </label>
      <label className={styles.check}>
        <input type="checkbox" checked={visible} disabled={busy} onChange={event => setVisible(event.target.checked)} />
        Show password
      </label>
      <button className={styles.primary} type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
    </form>
  )
}
