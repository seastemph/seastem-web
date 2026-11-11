import { useEffect, useRef } from 'react'
import SubscribeForm from './SubscribeForm.jsx'
import SubscribeWave from './SubscribeWave.jsx'
import styles from './SubscribeSection.module.css'

export default function SubscribeSection() {
  const bannerRef = useRef(null)

  useEffect(() => {
    const banner = bannerRef.current
    if (typeof IntersectionObserver !== 'function') return

    let inView = false
    const syncMotion = () => {
      banner.style.setProperty('--wave-play-state', inView && !document.hidden ? 'running' : 'paused')
    }
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting
      syncMotion()
    })
    observer.observe(banner)
    document.addEventListener('visibilitychange', syncMotion)
    return () => {
      observer.disconnect()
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
        <SubscribeWave className={styles.wave} />
      </div>
    </section>
  )
}
