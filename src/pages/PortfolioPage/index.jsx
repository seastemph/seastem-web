import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router'
import { loadPortfolio } from '../../features/portfolio/api.js'
import { categoriesFor, serviceGroups } from '../../features/portfolio/model.js'
import { ProjectCard } from '../../features/portfolio/ProjectCard.jsx'
import { PortfolioBanner } from './PortfolioBanner.jsx'
import PortfolioWave from './PortfolioWave.jsx'
import styles from './PortfolioPage.module.css'

const batch = 6
const filters = [{ id: 'all', name: 'All Projects' }, ...serviceGroups]

// ScrollRestoration runs before the asynchronous grid is tall enough to scroll.
let lastVisit

export default function PortfolioPage() {
  const { key } = useLocation()
  const [params, setParams] = useSearchParams()
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState({ status: 'loading' })
  const grid = useRef(null)
  const nextFocus = useRef(null)
  const filter = filters.find(item => item.id === params.get('filter')) || filters[0]
  const requested = Number(params.get('limit'))
  const limit = Number.isSafeInteger(requested) && requested > 0 && requested % batch === 0 ? requested : batch

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const projects = await loadPortfolio(controller.signal)
        if (!controller.signal.aborted) setResult({ status: 'loaded', projects })
      } catch {
        if (!controller.signal.aborted) setResult({ status: 'error' })
      }
    }
    load()
    return () => controller.abort()
  }, [attempt])

  useLayoutEffect(() => {
    if (result.status !== 'loaded') return
    const returning = lastVisit?.key === key
    if (returning) {
      window.scrollTo(0, lastVisit.y)
      nextFocus.current = lastVisit.index
      lastVisit = undefined
    }
    if (nextFocus.current !== null) {
      const link = grid.current.children[nextFocus.current]?.querySelector('a')
      link?.focus({ preventScroll: true })
      if (!returning && link?.matches(':focus-visible')) link.scrollIntoView({ block: 'nearest' })
      nextFocus.current = null
    }
  }, [key, result.status])

  function show(category, count = batch) {
    const next = new URLSearchParams(params)
    if (category === 'all') next.delete('filter')
    else next.set('filter', category)
    if (count === batch) next.delete('limit')
    else next.set('limit', count)
    setParams(next, { replace: true, preventScrollReset: true })
  }

  const projects = result.projects || []
  const matches = filter.id === 'all' ? projects : projects.filter(project => categoriesFor(project.services).includes(filter.id))
  const visible = matches.slice(0, limit)

  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <PortfolioWave />
        <div className={styles.kicker}>THE WORK BEHIND THE WAVE</div>
        <h1>OUR PORTFOLIO</h1>
        <p>Explore the websites, brands, and campaigns we’ve created.</p>
        <div className={styles.filters} role="group" aria-label="Filter projects">
          {filters.map(item => (
            <button type="button" key={item.id} aria-pressed={item.id === filter.id}
              onClick={() => { if (item.id !== filter.id) show(item.id) }}>
              {item.name}
            </button>
          ))}
        </div>
      </header>
      <section className={styles.results} aria-label="Projects">
        {result.status === 'loading' && <p className={styles.notice} role="status">Loading projects…</p>}
        {result.status === 'error' && (
          <div className={styles.notice}>
            <p role="alert">We couldn’t load the projects.</p>
            <button className={styles.action} type="button" onClick={() => {
              setResult({ status: 'loading' })
              setAttempt(value => value + 1)
            }}>Try again</button>
          </div>
        )}
        {result.status === 'loaded' && (
          <p className={visible.length ? styles.srOnly : styles.notice} role="status">
            {visible.length ? `Showing ${visible.length} of ${matches.length} ${matches.length === 1 ? 'project' : 'projects'}.` :
              filter.id === 'all' ? 'No projects to show yet.' : `No ${filter.name.toLowerCase()} projects yet.`}
          </p>
        )}
        <div ref={grid} className={styles.grid}>
          {visible.map((project, index) => (
            <ProjectCard key={project.id} project={project} onView={() => {
              lastVisit = { key, index, y: window.scrollY }
            }} />
          ))}
        </div>
        {matches.length > limit && (
          <button type="button" className={styles.action} onClick={() => {
            nextFocus.current = limit
            show(filter.id, limit + batch)
          }}>
            Load more projects
            <svg width="18" height="18" viewBox="0 0 20 20" stroke="currentColor" strokeWidth="1.8" fill="none" aria-hidden="true">
              <path d="M10 2v16M3 11l7 7 7-7" />
            </svg>
          </button>
        )}
      </section>
      <PortfolioBanner />
    </div>
  )
}
