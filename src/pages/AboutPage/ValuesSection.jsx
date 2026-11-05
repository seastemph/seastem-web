import { useEffect, useRef } from 'react'
import ValuesWave from './ValuesWave.jsx'
import styles from './ValuesSection.module.css'

const values = [
  ['Innovation', 'We embrace new ideas and technologies to create smarter, future-ready solutions.'],
  ['Integrity', 'We build lasting relationships through honesty, transparency, and accountability.'],
  ['Quality', 'We deliver solutions with precision, excellence, and attention to detail.'],
  ['Reliability', 'We provide dependable service and consistently fulfill our commitments to our clients.'],
]

export default function ValuesSection() {
  const gridRef = useRef(null)

  useEffect(() => {
    if (typeof IntersectionObserver !== 'function' || typeof window.matchMedia !== 'function') return
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (motion.matches) return

    const grid = gridRef.current
    const cards = Array.from(grid.children)
    grid.dataset.reveal = 'enabled'
    let nextStart = 0
    const observer = new IntersectionObserver(entries => {
      const entering = new Set(entries.filter(entry => entry.isIntersecting).map(entry => entry.target))
      const now = performance.now()
      // Cards that enter together follow reading order. A later card on a
      // phone starts as soon as it becomes visible, without a leftover delay.
      for (const card of cards) {
        if (!entering.has(card)) continue
        const start = Math.max(now, nextStart)
        card.style.setProperty('--card-delay', `${start - now}ms`)
        card.dataset.visible = 'true'
        nextStart = start + 150
        observer.unobserve(card)
      }
    }, { threshold: 0.08 })
    cards.forEach(card => observer.observe(card))

    function settle() {
      observer.disconnect()
      delete grid.dataset.reveal
    }
    function onMotionChange(event) {
      if (event.matches) settle()
    }
    motion.addEventListener('change', onMotionChange)
    return () => {
      settle()
      motion.removeEventListener('change', onMotionChange)
    }
  }, [])

  return (
    <section id="values" className={styles.section} aria-labelledby="values-heading">
      <div className={styles.content}>
        <header className={styles.intro}>
          <p className={styles.eyebrow}>The values behind every solution</p>
          <h2 id="values-heading" className={styles.heading}>Rooted in <span>values</span></h2>
          <p className={styles.description}>
            We turn ideas into thoughtful solutions that help your business move forward.
            From our first conversation to final delivery, we focus on getting the details
            right and being a partner you can count on.
          </p>
        </header>
        <ul className={styles.grid} ref={gridRef} role="list">
          {values.map(([title, description]) => (
            <li key={title} className={styles.card}>
              <h3>{title}</h3>
              <p>{description}</p>
            </li>
          ))}
        </ul>
      </div>
      <ValuesWave />
    </section>
  )
}
