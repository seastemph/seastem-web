import { useEffect, useRef } from 'react'
import styles from './ContactContours.module.css'

// The first and last points stay outside the card while the swell travels
// through the two broad bends. Each pose uses the same smooth cubic segments.
const poses = [
  'M -48 172 C 38 164 66 103 147 98 S 269 104 319 65 S 377 21 454 12',
  'M -48 172 C 46 158 84 81 161 82 S 265 111 321 70 S 364 29 454 12',
  'M -48 172 C 31 148 72 77 140 84 S 241 118 298 71 S 364 13 454 12',
  'M -48 172 C 18 161 53 101 126 103 S 239 103 291 58 S 379 10 454 12',
]
const cycle = [...poses, poses[0]].join(';')
const offsets = [0, 15, 30]

export default function ContactContours() {
  const svgRef = useRef(null)

  useEffect(() => {
    const svg = svgRef.current
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    let visible = false

    function syncMotion() {
      if (visible && !document.hidden && !preference.matches) svg.unpauseAnimations()
      else svg.pauseAnimations()
    }

    const observer = typeof IntersectionObserver === 'function'
      ? new IntersectionObserver(([entry]) => {
          visible = entry.isIntersecting
          syncMotion()
        })
      : null
    syncMotion()
    observer?.observe(svg)
    preference.addEventListener('change', syncMotion)
    document.addEventListener('visibilitychange', syncMotion)
    return () => {
      observer?.disconnect()
      preference.removeEventListener('change', syncMotion)
      document.removeEventListener('visibilitychange', syncMotion)
    }
  }, [])

  return (
    <svg ref={svgRef} className={styles.art} viewBox="0 0 420 140"
      preserveAspectRatio="none" aria-hidden="true" focusable="false">
      {offsets.map((offset, i) => (
        <path key={offset} transform={`translate(0 ${offset})`} d={poses[0]}
          vectorEffect="non-scaling-stroke">
          <animate attributeName="d" values={cycle} dur="8s" begin={`-${i * 0.38}s`}
            keyTimes="0;0.25;0.5;0.75;1" calcMode="spline"
            keySplines="0.36 0 0.64 1;0.36 0 0.64 1;0.36 0 0.64 1;0.36 0 0.64 1"
            repeatCount="indefinite" />
        </path>
      ))}
    </svg>
  )
}
