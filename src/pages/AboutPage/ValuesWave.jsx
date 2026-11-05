import { useEffect, useId, useRef } from 'react'
import styles from './ValuesWave.module.css'

// Resting heights sampled across the reference, from the left shore to the right.
const bands = [
  { name: 'mist', heights: [94, 161, 198, 191, 126, 56, 29, 22, 40], colors: ['#f0f2f2', '#d4e8f1', '#b8def0'], amplitude: 85, seconds: 12, delay: 0.9 },
  { name: 'ice', heights: [114, 174, 204, 195, 132, 60, 33, 43, 107], colors: ['#eef2f3', '#d3e8f2', '#abd9ee'], amplitude: 76, seconds: 13, delay: 1.3 },
  { name: 'foam', heights: [149, 213, 254, 246, 193, 139, 118, 158, 267], colors: ['#f4f4f2', '#dbeaf1', '#b9dfee'], amplitude: 70, seconds: 11.5, delay: 1.1 },
  { name: 'aqua', heights: [218, 266, 298, 294, 254, 205, 177, 199, 291], colors: ['#afdbee', '#c2e3f1', '#d6edf5'], amplitude: 64, seconds: 10.5, delay: 1.4 },
  { name: 'whitecap', heights: [240, 288, 309, 296, 253, 215, 211, 326, 545], colors: ['#f4f6f6', '#e4eef1', '#cee5ee'], amplitude: 65, seconds: 11, delay: 0.55 },
  { name: 'deep', heights: [248, 296, 317, 304, 261, 223, 219, 334, 553], colors: ['#aecfe1', '#4c7e9b', '#06314f'], amplitude: 65, seconds: 11, delay: 0.55 },
]

// This edge clips every band together. The blank space under it belongs to
// Digital Solutions, including the sweep back up above the right-hand panel.
const lowerEdge = { heights: [296, 370, 408, 419, 395, 349, 322, 360, 530], amplitude: 55, seconds: 11, delay: 0.55 }
const spacing = 180

function curve(band, phase, closeY) {
  const y = band.heights.map((height, i) => {
    const x = i / (band.heights.length - 1)
    const angle = 2 * Math.PI * (x - 1 / 24)
    // Advance the crest already present in the reference outline. Increasing
    // phase moves it left; phase zero gives back the original silhouette.
    const travel = Math.sin(angle + 2 * Math.PI * phase) - Math.sin(angle)
    // Keep the tapered right tip clear of the Digital Solutions panel.
    const weight = 1 - 0.95 * Math.max(0, (x - 0.75) / 0.25)
    return height + band.amplitude * weight * travel
  })
  let path = `M0 ${y[0].toFixed(1)}`
  for (let i = 0; i < y.length - 1; i++) {
    const x = i * spacing
    const first = y[i] + (y[i + 1] - y[Math.max(0, i - 1)]) / 6
    const second = y[i + 1] - (y[Math.min(y.length - 1, i + 2)] - y[i]) / 6
    path += ` C${x + 60} ${first.toFixed(1)} ${x + 120} ${second.toFixed(1)} ${x + spacing} ${y[i + 1].toFixed(1)}`
  }
  return path + ` V${closeY} H0 Z`
}

// Precompute a traveling swell. Matching first and last shapes make the loop seamless.
function movingCurve(band, closeY) {
  const frames = Array.from({ length: 32 }, (_, i) => curve(band, i / 32, closeY))
  return { ...band, path: frames[0], motion: [...frames, frames[0]].join(';') }
}

const ribbons = bands.map(band => movingCurve(band, 560))
const underside = movingCurve(lowerEdge, -32)

function Ripple({ band }) {
  return (
    <animate attributeName="d" values={band.motion} dur={`${band.seconds}s`}
      begin={`-${band.delay}s`} calcMode="linear" repeatCount="indefinite" />
  )
}

export default function ValuesWave() {
  const svgRef = useRef(null)
  const id = useId()

  useEffect(() => {
    const svg = svgRef.current
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    let visible = false

    function updatePlayback() {
      if (visible && !document.hidden && !preference.matches) svg.unpauseAnimations()
      else svg.pauseAnimations()
    }

    const observer = typeof IntersectionObserver === 'function'
      ? new IntersectionObserver(([entry]) => {
          visible = entry.isIntersecting
          updatePlayback()
        })
      : null
    observer?.observe(svg)
    preference.addEventListener('change', updatePlayback)
    document.addEventListener('visibilitychange', updatePlayback)
    updatePlayback()
    return () => {
      observer?.disconnect()
      preference.removeEventListener('change', updatePlayback)
      document.removeEventListener('visibilitychange', updatePlayback)
    }
  }, [])

  return (
    <svg ref={svgRef} className={styles.wave} viewBox="0 0 1440 550" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={`${id}-edge`}>
          <path d={underside.path}><Ripple band={underside} /></path>
        </clipPath>
        {ribbons.map(({ name, colors, heights }) => (
          <linearGradient key={name} id={`${id}-${name}`} gradientUnits="userSpaceOnUse"
            x1="0" x2="0" y1={Math.min(...heights)} y2={name === 'deep' ? 408 : 340}>
            <stop offset="0%" stopColor={colors[0]} />
            <stop offset="50%" stopColor={colors[1]} />
            <stop offset="100%" stopColor={colors[2]} />
          </linearGradient>
        ))}
      </defs>
      <g clipPath={`url(#${id}-edge)`}>
        {ribbons.map(band => (
          <path key={band.name} d={band.path} fill={`url(#${id}-${band.name})`}>
            <Ripple band={band} />
          </path>
        ))}
      </g>
    </svg>
  )
}
