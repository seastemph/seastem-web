import { useLayoutEffect, useRef } from 'react'
import SocialProfiles from '../../components/SocialProfiles.jsx'
import ContactForm from './ContactForm.jsx'
import waveMarkup from './ContactWave.svg?raw'
import styles from './LetsTalkSection.module.css'

const contacts = [
  { label: 'Email us', value: 'seastemph@gmail.com', href: 'mailto:seastemph@gmail.com' },
  { label: 'Call us', value: '+63 962 628 6899', href: 'tel:+639626286899' },
]

function ContactDetails() {
  return (
    <>
      <address>
        {contacts.map(({ label, value, href }) => (
          <a key={href} href={href} className={styles.channel}>
            <span className={styles.iconBox} aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
                {href.startsWith('mailto:') ? <>
                  <rect x="2" y="4.5" width="20" height="15" rx="3" />
                  <path d="m3.5 6 7.1 5.4a2.3 2.3 0 0 0 2.8 0L20.5 6" />
                </> : <path d="M6.5 3h2l2 4.8-2.4 1.9a14 14 0 0 0 6.2 6.2l1.9-2.4 4.8 2v2c0 2.2-1.5 3.7-3.6 3.4C9.6 19.8 4.2 14.4 3.1 6.6 2.8 4.5 4.3 3 6.5 3Z" />}
              </svg>
            </span>
            <span><strong>{label}</strong><span className={styles.channelValue}>{value}</span></span>
          </a>
        ))}
      </address>
      <p className={styles.eyebrow}>Your partner in digital growth</p>
      <SocialProfiles />
    </>
  )
}

export default function LetsTalkSection() {
  const sectionRef = useRef(null)

  useLayoutEffect(() => {
    if (typeof IntersectionObserver !== 'function' || !window.matchMedia) return
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (motion.matches) return

    const panels = sectionRef.current.querySelectorAll('[data-contact-panel]')
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entry.target.dataset.enter = 'shown'
        observer.unobserve(entry.target)
      }
    })
    for (const panel of panels) {
      panel.dataset.enter = 'waiting'
      observer.observe(panel)
    }
    function finish() {
      observer.disconnect()
      for (const panel of panels) delete panel.dataset.enter
    }
    function onMotionChange(event) { if (event.matches) finish() }
    motion.addEventListener('change', onMotionChange)
    return () => {
      finish()
      motion.removeEventListener('change', onMotionChange)
    }
  }, [])

  return (
    <section ref={sectionRef} className={styles.section} aria-labelledby="lets-talk-heading"
      onFocusCapture={event => {
        const panel = event.target.closest('[data-contact-panel]')
        if (panel) panel.dataset.enter = 'shown'
      }}
    >
      <div className={styles.layout}>
        <header className={styles.intro} data-contact-panel="">
          <p className={styles.eyebrow}>Contact us</p>
          <h1 id="lets-talk-heading">Let’s talk</h1>
          <p className={styles.description}>Tell us what’s working, what isn’t, and where you want to go. Whether you have a clear goal or aren’t sure where to start, we’re here to listen, understand your challenges, and help you make sense of the next step.</p>
        </header>
        <div className={styles.formPanel} data-contact-panel=""><ContactForm /></div>
        <div className={styles.details} data-contact-panel=""><ContactDetails /></div>
      </div>
      {/* Inline the bundled artwork so its motion query follows this document's preference. */}
      <div className={styles.wave} aria-hidden="true" dangerouslySetInnerHTML={{ __html: waveMarkup }} />
    </section>
  )
}
