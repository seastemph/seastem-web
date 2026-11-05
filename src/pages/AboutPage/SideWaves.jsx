import { useEffect, useId, useRef, useState } from 'react'
import styles from './SideWaves.module.css'

// Horizontal distances from the outer edge at eight heights, top to bottom.
// The pale outer fold bows inward; the foam and blue current curl back sooner.
const layers = [
  { name: 'mist', edge: [-26, 47, 132, 185, 213, 217, 181, 156], colors: ['#bcdce9', '#dcebf0', '#f4f7f7'], amplitude: 20, travel: 0.85, seconds: [21, 24], phase: 0.10 },
  { name: 'tide', edge: [-37, 24, 112, 160, 178, 143, 111, 148], colors: ['#99cfe5', '#b6dbe9', '#dcebf1'], amplitude: 25, travel: -0.90, seconds: [18, 21], phase: 0.42 },
  { name: 'foam', edge: [-55, 8, 79, 100, 52, -7, 12, 118], colors: ['#f9fcfc', '#deedf2', '#f4f8f8'], amplitude: 14, travel: 1.05, seconds: [14, 17], phase: 0.65 },
  { name: 'current', edge: [-65, -5, 60, 75, 29, -25, -6, 70], colors: ['#83bfd9', '#a3d5e8', '#bfdfed'], amplitude: 19, travel: -0.72, seconds: [16, 19], phase: 0.28 },
]

// A swell travels along each outline. Cubic segments share a tangent at each
// knot, and extend beyond the SVG at both ends so no moving seam is exposed.
function outline({ edge, amplitude, travel }, phase) {
  const x = edge.map((base, i) => {
    const depth = i / (edge.length - 1)
    return phase == null ? base : base + amplitude * Math.sin(Math.PI * depth)
      * Math.sin(2 * Math.PI * (phase + travel * depth))
  })
  let d = `M -90 -32 H ${x[0]}`
  for (let i = 0; i < x.length - 1; i++) {
    const y = -32 + 112 * i
    const a = x[i] + (x[i + 1] - x[Math.max(0, i - 1)]) / 6
    const b = x[i + 1] - (x[Math.min(x.length - 1, i + 2)] - x[i]) / 6
    d += ` C ${a.toFixed(1)} ${y + 37} ${b.toFixed(1)} ${y + 75} ${x[i + 1].toFixed(1)} ${y + 112}`
  }
  return d + ' H -90 Z'
}

// Prepare the poses once. SVG handles the in-between frames without JS on scroll or paint.
const ribbons = layers.map(layer => {
  const poses = Array.from({ length: 16 }, (_, i) => outline(layer, i / 16))
  return { ...layer, rest: outline(layer, null), loop: [...poses, poses[0]].join(';') }
})

const reduceMotion = '(prefers-reduced-motion: reduce)'

export default function SideWaves() {
  const ref = useRef(null)
  const id = useId()
  const [reduced, setReduced] = useState(() => window.matchMedia(reduceMotion).matches)

  useEffect(() => {
    const container = ref.current
    const svgs = container.querySelectorAll('svg')
    const preference = window.matchMedia(reduceMotion)
    let inView = true
    function syncPlayback() {
      for (const svg of svgs) {
        if (inView && !document.hidden && !preference.matches) svg.unpauseAnimations()
        else svg.pauseAnimations()
      }
    }
    function syncPreference() {
      setReduced(preference.matches)
      syncPlayback()
    }
    const observer = typeof IntersectionObserver === 'function'
      ? new IntersectionObserver(([entry]) => {
          inView = entry.isIntersecting
          syncPlayback()
        })
      : null
    observer?.observe(container)
    preference.addEventListener('change', syncPreference)
    document.addEventListener('visibilitychange', syncPlayback)
    syncPreference()
    return () => {
      observer?.disconnect()
      preference.removeEventListener('change', syncPreference)
      document.removeEventListener('visibilitychange', syncPlayback)
    }
  }, [])

  return (
    <div className={styles.waves} ref={ref} aria-hidden="true">
      {['left', 'right'].map((side, index) => (
        <svg key={side} className={styles[side]} viewBox="0 0 256 740" preserveAspectRatio="none" focusable="false">
          <defs>
            {ribbons.map(({ name, colors }) => (
              <linearGradient key={name} id={`${id}-${side}-${name}`} x1="0%" y1="85%" x2="100%" y2="25%">
                <stop offset="0%" stopColor={colors[0]} />
                <stop offset="55%" stopColor={colors[1]} />
                <stop offset="100%" stopColor={colors[2]} />
              </linearGradient>
            ))}
          </defs>
          <g transform={index === 1 ? 'translate(256 0) scale(-1 1)' : undefined}>
            {ribbons.map(({ name, rest, loop, seconds, phase }) => (
              <path key={name} d={rest} fill={`url(#${id}-${side}-${name})`}>
                {!reduced && (
                  <animate attributeName="d" values={loop} dur={`${seconds[index]}s`}
                    begin={`-${(phase + index * 0.37) * seconds[index]}s`} repeatCount="indefinite" />
                )}
              </path>
            ))}
          </g>
        </svg>
      ))}
    </div>
  )
}
