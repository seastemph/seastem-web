import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import PackageEstimator from '../../features/packages/PackageEstimator.jsx'
import ribbon from '../../features/packages/package-ribbon.svg'
import useServicesReveal from './useServicesReveal.js'
import styles from './PackageSection.module.css'

const services = [
  { id: 'website', name: 'Website Services' },
  { id: 'marketing', name: 'Marketing Services' },
]

function PublishedPackages() {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState({ status: 'loading' })

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const response = await fetch('/api/packages', { signal: controller.signal })
        if (!response.ok) throw new Error('Catalog unavailable')
        const body = await response.json()
        if (!Array.isArray(body.packages)) throw new Error('Invalid catalog')
        if (!controller.signal.aborted) setResult({ status: 'loaded', packages: body.packages })
      } catch {
        if (!controller.signal.aborted) setResult({ status: 'error' })
      }
    }
    load()
    return () => controller.abort()
  }, [attempt])

  if (result.status === 'loaded' && result.packages.length) return <PackageEstimator packages={result.packages} />
  if (result.status === 'loading') return <p className={styles.notice} role="status">Loading website packages…</p>
  return (
    <div className={styles.notice}>
      <p role="status">{result.status === 'error' ? 'We couldn’t load the package estimates.' : 'Website packages are being prepared.'}</p>
      {result.status === 'error' && <button type="button" onClick={() => {
        setResult({ status: 'loading' })
        setAttempt(number => number + 1)
      }}>Try again</button>}
      <Link to="/contact#contact-form">Contact us for an estimate</Link>
    </div>
  )
}

export default function PackageSection({ packages }) {
  const headingId = useId()
  const ref = useServicesReveal()
  const tabs = useRef([])
  const [service, setService] = useState('website')

  function moveTab(event, index) {
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? services.length - 1 :
      event.key === 'ArrowRight' ? (index + 1) % services.length :
        event.key === 'ArrowLeft' ? (index + services.length - 1) % services.length : null
    if (next === null) return
    event.preventDefault()
    setService(services[next].id)
    tabs.current[next]?.focus()
  }

  return (
    <section id={packages ? undefined : 'packages'} className={styles.section} aria-labelledby={headingId}>
      <div className={styles.masthead} ref={ref}>
        <img src={ribbon} alt="" className={styles.leftWave} width="224" height="440" />
        <img src={ribbon} alt="" className={styles.rightWave} width="224" height="440" />
        <header data-services-reveal="">
          <p className={styles.eyebrow}>The right support for your next wave</p>
          <h2 id={headingId}>Choose your next step</h2>
          <p className={styles.description}>Explore packages built to strengthen your online presence and support growth.</p>
          <div className={styles.serviceTabs} role="tablist" aria-label="Service category">
            {services.map((item, index) => (
              <button key={item.id} ref={node => { tabs.current[index] = node }}
                type="button" role="tab" id={headingId + '-' + item.id + '-tab'}
                aria-controls={headingId + '-' + item.id + '-panel'}
                aria-selected={service === item.id} tabIndex={service === item.id ? 0 : -1}
                onClick={() => setService(item.id)} onKeyDown={event => moveTab(event, index)}>
                {item.name}
              </button>
            ))}
          </div>
        </header>
      </div>
      <div className={styles.content}>
        <div role="tabpanel" id={headingId + '-website-panel'} aria-labelledby={headingId + '-website-tab'}
          hidden={service !== 'website'} tabIndex={0}>
          {packages ? (packages.length > 0 && <PackageEstimator packages={packages} preview />) : <PublishedPackages />}
        </div>
        <div role="tabpanel" id={headingId + '-marketing-panel'} aria-labelledby={headingId + '-marketing-tab'}
          hidden={service !== 'marketing'} tabIndex={0}>
          <div className={styles.marketing}>
            <p className={styles.marketingKicker}>Your next wave</p>
            <h3>Marketing Services</h3>
            <p>Tell us your goals and we’ll recommend the right mix of marketing services for your business.</p>
            <ul>
              <li>Social Media Management</li>
              <li>Search Engine Optimization</li>
              <li>Email Marketing</li>
              <li>Brand &amp; Design</li>
            </ul>
            <p>Scope and pricing are prepared after consultation.</p>
            {packages ? <button className={styles.marketingAction} type="button" disabled>Discuss your project</button> :
              <Link className={styles.marketingAction} to="/contact#contact-form"
                state={{ quoteMessage: 'I’d like to discuss marketing services for my business.' }}>Discuss your project</Link>}
          </div>
        </div>
      </div>
    </section>
  )
}
