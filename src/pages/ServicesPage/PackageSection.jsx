import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import PackageEstimator from '../../features/packages/PackageEstimator.jsx'
import MarketingSelector from '../../features/marketing/MarketingSelector.jsx'
import ribbon from '../../features/packages/package-ribbon.svg'
import useServicesReveal from './useServicesReveal.js'
import styles from './PackageSection.module.css'

const services = [
  { id: 'website', name: 'Website Services' },
  { id: 'marketing', name: 'Marketing Services' },
]

function PublishedPackages({ category = 'website' }) {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState({ status: 'loading' })
  const marketing = category === 'marketing'
  const endpoint = marketing ? '/api/marketing-packages' : '/api/packages'

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const response = await fetch(endpoint, {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]), cache: 'no-store',
        })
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
  }, [attempt, endpoint])

  if (result.status === 'loaded' && result.packages.length) {
    return marketing ? <MarketingSelector packages={result.packages} /> : <PackageEstimator packages={result.packages} />
  }
  if (result.status === 'loading') return <p className={styles.notice} role="status">Loading {category} packages…</p>
  return (
    <div className={styles.notice}>
      <p role="status">{result.status === 'error' ? 'We couldn’t load the package estimates.' :
        marketing ? 'Marketing packages are being prepared.' : 'Website packages are being prepared.'}</p>
      {result.status === 'error' && <button type="button" onClick={() => {
        setResult({ status: 'loading' })
        setAttempt(number => number + 1)
      }}>Try again</button>}
      <Link to="/contact#contact-form">Contact us for an estimate</Link>
    </div>
  )
}

export default function PackageSection({ packages, marketingPackages, initialService = 'website', initialMarketingGroupId, initialMarketingPlanId }) {
  const headingId = useId()
  const ref = useServicesReveal()
  const tabs = useRef([])
  const [service, setService] = useState(initialService)
  const [marketingVisited, setMarketingVisited] = useState(initialService === 'marketing')
  const preview = packages !== undefined || marketingPackages !== undefined

  function chooseService(next) {
    setService(next)
    if (next === 'marketing') setMarketingVisited(true)
  }

  function moveTab(event, index) {
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? services.length - 1 :
      event.key === 'ArrowRight' ? (index + 1) % services.length :
        event.key === 'ArrowLeft' ? (index + services.length - 1) % services.length : null
    if (next === null) return
    event.preventDefault()
    chooseService(services[next].id)
    tabs.current[next]?.focus()
  }

  return (
    <section id={preview ? undefined : 'packages'} className={styles.section} aria-labelledby={headingId}>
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
                onClick={() => chooseService(item.id)} onKeyDown={event => moveTab(event, index)}>
                {item.name}
              </button>
            ))}
          </div>
        </header>
      </div>
      <div className={styles.content}>
        <div role="tabpanel" id={headingId + '-website-panel'} aria-labelledby={headingId + '-website-tab'}
          hidden={service !== 'website'} tabIndex={0}>
          {preview ? (packages?.length > 0 ? <PackageEstimator packages={packages} preview /> :
            <p className={styles.notice}>No website package in this preview.</p>) : <PublishedPackages />}
        </div>
        <div role="tabpanel" id={headingId + '-marketing-panel'} aria-labelledby={headingId + '-marketing-tab'}
          hidden={service !== 'marketing'} tabIndex={0}>
          {preview ? (marketingPackages?.length > 0 ? <MarketingSelector packages={marketingPackages} preview
            initialGroupId={initialMarketingGroupId} initialPlanId={initialMarketingPlanId} /> :
            <p className={styles.notice}>No marketing package in this preview.</p>) :
            marketingVisited && <PublishedPackages category="marketing" />}
        </div>
      </div>
    </section>
  )
}
