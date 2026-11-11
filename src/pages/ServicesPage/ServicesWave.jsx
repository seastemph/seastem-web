import { useEffect, useId, useRef } from 'react'
import styles from './ServicesWave.module.css'

// Each ribbon joins at the same height and tangent, so its repeat has no seam.
function ribbon(top, bottom) {
  return `M0 ${top[0]} C420 ${top[1]} 1020 ${top[2]} 1440 ${top[3]}
    C1860 ${top[4]} 2460 ${top[5]} 2880 ${top[0]}
    L2880 ${bottom[0]} C2460 ${bottom[5]} 1860 ${bottom[4]} 1440 ${bottom[3]}
    C1020 ${bottom[2]} 420 ${bottom[1]} 0 ${bottom[0]} Z`
}

const layers = [
  { name: 'deep', duration: 32, path: ribbon([150, 180, -35, 55, 145, 120], [290, 355, 250, 345, 440, 225]) },
  { name: 'blue', duration: 38, path: ribbon([200, 235, 70, 145, 220, 165], [300, 360, 255, 345, 435, 240]) },
  { name: 'foam', duration: 28, path: ribbon([235, 275, 100, 225, 350, 195], [267, 308, 148, 260, 372, 226]) },
  { name: 'shore', duration: 35, path: ribbon([248, 290, 125, 245, 365, 206], [290, 365, 230, 345, 460, 215]) },
]

export default function ServicesWave() {
  const id = useId()
  const waveRef = useRef(null)

  useEffect(() => {
    const wave = waveRef.current
    if (!window.IntersectionObserver) return
    let visible = false
    function updatePlayback() {
      wave.style.setProperty('--wave-play-state', visible && !document.hidden ? 'running' : 'paused')
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      updatePlayback()
    })
    observer.observe(wave)
    document.addEventListener('visibilitychange', updatePlayback)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', updatePlayback)
    }
  }, [])

  return (
    <div ref={waveRef} className={styles.wave} aria-hidden="true">
      <svg viewBox="0 0 1440 380" preserveAspectRatio="none" focusable="false">
        <defs>
          <linearGradient id={`${id}-deep`} x1="0" y1="25" x2="0" y2="285" gradientUnits="userSpaceOnUse">
            <stop stopColor="#073552" />
            <stop offset=".2" stopColor="#0e3e61" />
            <stop offset=".7" stopColor="#9bc9dc" />
            <stop offset="1" stopColor="#c5e5f0" />
          </linearGradient>
          <linearGradient id={`${id}-blue`} x1="0" y1="90" x2="0" y2="310" gradientUnits="userSpaceOnUse">
            <stop stopColor="#79b2cc" />
            <stop offset=".5" stopColor="#afd9ea" />
            <stop offset="1" stopColor="#cde8f2" />
          </linearGradient>
          <linearGradient id={`${id}-foam`} x1="0" y1="140" x2="0" y2="300" gradientUnits="userSpaceOnUse">
            <stop stopColor="#f8fbfc" />
            <stop offset="1" stopColor="#e4eff3" />
          </linearGradient>
          <linearGradient id={`${id}-shore`} x1="0" y1="165" x2="0" y2="350" gradientUnits="userSpaceOnUse">
            <stop stopColor="#b7dfed" />
            <stop offset=".55" stopColor="#c4e3ef" />
            <stop offset="1" stopColor="#eff2f2" />
          </linearGradient>
        </defs>
        {layers.map(({ name, duration, path }) => (
          <g key={name} className={styles.layer} style={{ '--period': `${duration}s` }} fill={`url(#${id}-${name})`}>
            <path d={path} />
            <path d={path} transform="translate(2880 0)" />
          </g>
        ))}
      </svg>
    </div>
  )
}
