import { useEffect, useId, useRef, useState } from 'react'
import styles from './shared.module.css'

export function Reveal({ children, className = '', style, delay = 0, ...props }) {
  const ref = useRef(null)
  const [shown, setShown] = useState(() => !window.IntersectionObserver || window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    if (shown) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setShown(true)
    })
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [shown])
  return (
    <div {...props} ref={ref} className={`${styles.reveal} ${className}`} data-reveal={shown ? 'shown' : 'waiting'}
      style={{ ...style, '--reveal-delay': `${delay}ms` }} onFocusCapture={() => setShown(true)}>
      {children}
    </div>
  )
}

// Each strip carries two identical periods so a one-period translation loops seamlessly.
const tide = 'c120 0 160 -27 300 -27s180 27 300 27'
const swell = 'c120 0 155 31 300 31s185 -31 300 -31'
const skin = 'c122 0 160 -18 300 -18s180 18 300 18'
export function Waves({ variant = 'low' }) {
  const gradient = useId()
  const isLine = variant === 'lines'
  const layers = isLine
    ? [[51, skin], [64, skin], [77, skin]]
    : [[40, tide], [52, swell], [82, skin]]
  return (
    <svg className={`${styles.waves} ${styles[variant]}`} data-wave={variant} viewBox="0 0 1200 112" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={gradient} x2="0" y2="1" gradientUnits="objectBoundingBox">
          <stop stopColor="#a7d8e8"/><stop offset="1" stopColor="#6bb4d0"/>
        </linearGradient>
      </defs>
      {layers.map(([y, curve], i) => {
        const fill = [`url(#${gradient})`, '#e3f0f4', variant === 'broad' ? '#f7fbfd' : '#f4fafd'][i]
        const path = 'M-600 ' + y + ' ' + curve.repeat(5)
        return <path key={i} className={styles.tide} d={isLine ? path : path + 'V138H-600Z'}
          fill={isLine ? 'none' : fill} stroke={isLine ? 'currentColor' : 'none'}
          strokeWidth={isLine ? 1.35 : undefined} vectorEffect="non-scaling-stroke"
          style={{ '--period': [18, 21, 24][i] + 's', '--phase': [-4, -11, -17][i] + 's' }} />
      })}
    </svg>
  )
}

export function ServiceActions({ packagesHref = '/packages' }) {
  return (
    <div className={styles.actions}>
      <a className={styles.contact} href="/contact">Discuss your project <span aria-hidden="true">→</span></a>
      {packagesHref && <a className={styles.packages} href={packagesHref}>Explore packages</a>}
    </div>
  )
}

export function ContactBanner() {
  return (
    <Reveal className={styles.bannerWrap}>
      <section className={styles.banner} aria-label="Discuss your project">
        <h2>What’s next for your business?</h2>
        <ServiceActions />
        <div className={styles.bannerArt}><Waves variant="lines" /></div>
      </section>
    </Reveal>
  )
}
