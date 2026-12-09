import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import LayeredWaves from '../../components/LayeredWaves.jsx'
import styles from './ContactUsSection.module.css'

export default function ContactUsSection() {
  const sectionRef = useRef(null)
  const [isRunning, setIsRunning] = useState(false)

  useEffect(() => {
    let visible = typeof IntersectionObserver !== 'function'
    function syncMotion() { setIsRunning(visible && !document.hidden) }
    const observer = typeof IntersectionObserver === 'function'
      ? new IntersectionObserver(([entry]) => {
          visible = entry.isIntersecting
          syncMotion()
        })
      : null
    observer?.observe(sectionRef.current)
    document.addEventListener('visibilitychange', syncMotion)
    syncMotion()
    return () => {
      observer?.disconnect()
      document.removeEventListener('visibilitychange', syncMotion)
    }
  }, [])

  return (
    <section ref={sectionRef} id="get-in-touch" className={styles.section} aria-labelledby="about-contact-title">
      <div className={styles.waves} aria-hidden="true"><LayeredWaves isRunning={isRunning} /></div>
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
