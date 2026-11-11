import { socialLinks } from '../config/navigation.js'
import styles from './SocialProfiles.module.css'

function SocialIcon({ id }) {
  if (id === 'facebook') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path fill="currentColor" d="M13.7 21v-8.2h2.8l.4-3.2h-3.2v-2c0-.9.2-1.5 1.6-1.5H17V3.2c-.3 0-1.3-.2-2.5-.2-2.5 0-4.1 1.5-4.1 4.3v2.3H7.7v3.2h2.7V21h3.3Z" />
      </svg>
    )
  }

  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
      <rect x="4" y="4" width="16" height="16" rx="4.5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.2" cy="6.9" r=".8" fill="currentColor" stroke="none" />
    </svg>
  )
}

export default function SocialProfiles({ className = '' }) {
  return (
    <ul className={`${styles.list} ${className}`} aria-label="Social profiles">
      {socialLinks.filter(({ id }) => id !== 'google-business').map(({ id, label }) => (
        <li key={id}>
          <span className={styles.icon} role="img" aria-label={`${label} — profile link coming soon`}>
            <SocialIcon id={id} />
          </span>
        </li>
      ))}
    </ul>
  )
}
