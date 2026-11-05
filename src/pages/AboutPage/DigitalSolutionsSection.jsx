import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import styles from './DigitalSolutionsSection.module.css'

const steps = [
  ['Understand your business', 'We start with a conversation about your goals, needs, and challenges.'],
  ['Identify what matters', 'We uncover underlying issues to determine where solutions can make a difference.'],
  ['Recommend with clarity', 'We explain what fits your business and why, so you can make informed decisions.'],
  ['Integrate the right solutions', 'We bring technology, automation, web, and marketing together around your needs.'],
]

const benefits = [
  ['A clear starting point', 'Know which challenges to address before investing in solutions.'],
  ['Confidence in your decisions', 'Understand the reasoning behind every recommendation.'],
  ['Solutions that work together', 'Connect your tools and efforts around shared business goals.'],
]

export default function DigitalSolutionsSection() {
  const gridRef = useRef(null)

  useEffect(() => {
    if (typeof IntersectionObserver !== 'function' || typeof window.matchMedia !== 'function') return
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (motion.matches) return

    const grid = gridRef.current
    let observer
    grid.dataset.reveal = 'waiting'
    function stopObserving() {
      observer?.disconnect()
      window.removeEventListener('resize', observeCenter)
    }
    function observeCenter() {
      observer?.disconnect()
      // A pixel inset follows viewport height, including on short landscape screens.
      const halfHeight = Math.round(document.documentElement.clientHeight / 2)
      observer = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting && grid.dataset.reveal === 'waiting') {
          grid.dataset.reveal = 'entered'
          stopObserving()
        }
      }, { rootMargin: `0px 0px -${halfHeight}px 0px` })
      observer.observe(grid)
    }
    function onPreferenceChange(event) {
      if (event.matches) {
        delete grid.dataset.reveal
        stopObserving()
      }
    }
    observeCenter()
    window.addEventListener('resize', observeCenter)
    motion.addEventListener('change', onPreferenceChange)
    return () => {
      stopObserving()
      delete grid.dataset.reveal
      motion.removeEventListener('change', onPreferenceChange)
    }
  }, [])

  return (
    <section id="digital-solutions" className={styles.section} aria-labelledby="solutions-heading">
      <div className={styles.content}>
        <div>
          <header>
            <p className={styles.eyebrow}>What we do</p>
            <h2 id="solutions-heading" className={styles.heading}>Digital solutions</h2>
            <p className={styles.intro}>We bring your ideas to life with solutions that simplify your work, connect you with customers, and support your growth.</p>
          </header>
          <ol ref={gridRef} className={styles.steps} role="list">
            {steps.map(([title, description], index) => (
              <li key={title} className={styles.card} style={{ '--step-delay': `${index * 300}ms` }}>
                <h3>{title}</h3>
                <p>{description}</p>
              </li>
            ))}
          </ol>
        </div>
        <aside className={styles.panel} aria-labelledby="clarity-heading">
          <p className={styles.eyebrow}>Why choose us</p>
          <h3 id="clarity-heading" className={styles.panelTitle}>Clarity before solutions</h3>
          <p>We listen, uncover your needs, and explain our recommendations, so every solution serves a purpose.</p>
          <ul className={styles.benefits}>
            {benefits.map(([title, description]) => (
              <li key={title}><strong>{title}</strong><p>{description}</p></li>
            ))}
          </ul>
          <Link className={styles.contact} to="/contact">Let’s Talk <span aria-hidden="true">→</span></Link>
        </aside>
      </div>
    </section>
  )
}
