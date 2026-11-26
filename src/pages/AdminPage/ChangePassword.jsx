import { useRef, useState } from 'react'
import styles from './AdminPage.module.css'

export default function ChangePassword({ email, required, onChangePassword, onCancel, busy }) {
  const submitting = useRef(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    if (busy || submitting.current) return
    const form = event.currentTarget
    const fields = new FormData(form)
    if (fields.get('newPassword') !== fields.get('confirmation')) {
      setError('The new passwords do not match.')
      form.elements.confirmation.focus()
      return
    }
    if (fields.get('newPassword') === fields.get('currentPassword')) {
      setError('Choose a password different from your current password.')
      form.elements.newPassword.focus()
      return
    }
    submitting.current = true
    setError('')
    try {
      await onChangePassword({ currentPassword: fields.get('currentPassword'), newPassword: fields.get('newPassword') })
    } finally {
      form.reset()
      submitting.current = false
    }
  }

  return (
    <section className={styles.signIn}>
      <h2>{required ? 'Set your new password' : 'Change password'}</h2>
      <p>{required ? 'Replace your temporary password before editing packages.' : 'Choose a unique password for your Seastem account.'}</p>
      <form className={styles.authForm} onSubmit={submit} aria-busy={busy}>
        <input className={styles.srOnly} type="text" name="email" autoComplete="username" value={email} readOnly tabIndex={-1} aria-label="Account email" />
        <label className={styles.field}>
          Current password
          <input name="currentPassword" type="password" autoComplete="current-password" required maxLength={128} readOnly={busy} />
        </label>
        <label className={styles.field}>
          New password
          <input name="newPassword" type="password" autoComplete="new-password" aria-describedby="new-password-help" minLength={12} maxLength={128} required readOnly={busy} />
        </label>
        <p id="new-password-help" className={styles.help}>Use 12–128 characters, with more than just numbers or one repeated character. A memorable phrase works well.</p>
        <label className={styles.field}>
          Confirm new password
          <input name="confirmation" type="password" autoComplete="new-password" minLength={12} maxLength={128} required readOnly={busy} />
        </label>
        {error && <p role="alert" className={styles.warning}>{error}</p>}
        <div className={styles.actions}>
          <button className={styles.primary} type="submit" disabled={busy}>{busy ? 'Updating password…' : 'Update password'}</button>
          {!required && <button className={styles.secondary} type="button" disabled={busy} onClick={onCancel}>Cancel</button>}
        </div>
      </form>
    </section>
  )
}
