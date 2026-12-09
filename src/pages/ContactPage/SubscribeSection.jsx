import { useEffect, useRef, useState } from 'react'
import SubscribeForm from './SubscribeForm.jsx'
import LayeredWaves from '../../components/LayeredWaves.jsx'
import styles from './SubscribeSection.module.css'

export default function SubscribeSection() {
  const bannerRef = useRef(null)
  const [isRunning, setIsRunning] = useState(false)

  useEffect(() => {
    const banner = bannerRef.current
    let inView = typeof IntersectionObserver !== 'function'
    const syncMotion = () => {
      setIsRunning(inView && !document.hidden)
    }
    const observer = typeof IntersectionObserver === 'function'
      ? new IntersectionObserver(([entry]) => {
          inView = entry.isIntersecting
          syncMotion()
        })
      : null
    observer?.observe(banner)
    document.addEventListener('visibilitychange', syncMotion)
    syncMotion()
    return () => {
      observer?.disconnect()
      document.removeEventListener('visibilitychange', syncMotion)
    }
  }, [])

  return (
    <section className={styles.section} aria-labelledby="newsletter-title">
      <div ref={bannerRef} className={styles.banner}>
        <div className={styles.copy}>
          <p className={styles.eyebrow}>Seastem newsletter</p>
          <h2 id="newsletter-title">Catch the next wave</h2>
          <p className={styles.description}>Get fresh insights, practical tips, and updates from SEASTEM straight to your inbox.</p>
        </div>
        <div className={styles.signup}><SubscribeForm /></div>
        <div className={styles.wave} aria-hidden="true"><LayeredWaves isRunning={isRunning} /></div>
      </div>
    </section>
  )
}
