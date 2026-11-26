import { useEffect, useId, useState } from 'react'
import { Link } from 'react-router'
import PackageEstimator from '../../features/packages/PackageEstimator.jsx'
import ribbon from '../../features/packages/package-ribbon.svg'
import useServicesReveal from './useServicesReveal.js'
import styles from './PackageSection.module.css'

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
  return (
    <section id={packages ? undefined : 'packages'} className={styles.section} aria-labelledby={headingId}>
      <div className={styles.masthead} ref={ref}>
        <img src={ribbon} alt="" className={styles.leftWave} width="224" height="440" />
        <img src={ribbon} alt="" className={styles.rightWave} width="224" height="440" />
        <header data-services-reveal="">
          <p className={styles.eyebrow}>Package estimate</p>
          <h2 id={headingId}>Choose your next step</h2>
          <p className={styles.description}>Compare website packages and shape a project that fits your business.</p>
        </header>
      </div>
      <div className={styles.content}>
        {packages ? (packages.length > 0 && <PackageEstimator packages={packages} preview />) : <PublishedPackages />}
      </div>
    </section>
  )
}
