import { Link } from 'react-router'
import ContactContours from './ContactContours.jsx'
import styles from './ContactUsSection.module.css'

export default function ContactUsSection() {
  return (
    <section id="get-in-touch" className={styles.section} aria-labelledby="about-contact-title">
      <div className={styles.contours} aria-hidden="true"><ContactContours /></div>
      <div className={styles.content}>
        <div>
          <p className={styles.eyebrow}>Work with Seastem</p>
          <h2 id="about-contact-title" className={styles.title}>What’s next for your business?</h2>
          <p className={styles.description}>Tell us what you’re working on. We’ll help you find the right next step.</p>
        </div>
        <Link className={styles.button} to="/contact">
          Contact us <span aria-hidden="true">→</span>
        </Link>
      </div>
    </section>
  )
}
