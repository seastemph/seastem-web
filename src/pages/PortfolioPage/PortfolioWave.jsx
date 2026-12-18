import { useEffect, useId, useRef } from 'react'
import styles from './PortfolioPage.module.css'

function draw(bands, elapsed) {
  // The bands have different periods, so keep the phase continuous across sweeps.
  const phase = 2 * Math.PI * elapsed / 22000
  const paths = ['', '', '', '']
  for (let x = 0; x <= 1900; x += 10) {
    const theta = (x - 108) * 2 * Math.PI / 2280 - phase
    const y = 135 - 89 * Math.cos(theta)
    const white = y + 56 + 3 * Math.sin(theta - phase)
    const blue = white + 28 + 13 * Math.cos(theta - .34 * Math.sin(phase)) + 4 * Math.sin(phase * 2 - .6 * theta)
    const light = blue + 38 + 14 * Math.cos(theta - .45) + 6 * Math.sin(theta - phase)
    const command = (x ? 'L' : 'M') + x + ' '
    paths[0] += command + y.toFixed(2)
    paths[1] += command + white.toFixed(2)
    paths[2] += command + blue.toFixed(2)
    paths[3] += command + light.toFixed(2)
  }
  bands.forEach((band, index) => band.setAttribute('d', paths[index] + 'L1900 400H0Z'))
}

export default function PortfolioWave() {
  const id = useId()
  const wave = useRef(null)

  useEffect(() => {
    const bands = wave.current.querySelectorAll('path')
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
    let visible = typeof IntersectionObserver !== 'function'
    let elapsed = 0
    let frame, last

    function animate(now) {
      if (last !== undefined) elapsed += Math.min(now - last, 80)
      last = now
      draw(bands, elapsed)
      frame = requestAnimationFrame(animate)
    }

    function sync() {
      cancelAnimationFrame(frame)
      last = undefined
      if (reduce.matches) draw(bands, 0)
      else if (visible && !document.hidden) frame = requestAnimationFrame(animate)
    }

    draw(bands, 0)
    const observer = visible ? null : new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      sync()
    })
    observer?.observe(wave.current)
    reduce.addEventListener('change', sync)
    document.addEventListener('visibilitychange', sync)
    if (visible) sync()
    return () => {
      cancelAnimationFrame(frame)
      observer?.disconnect()
      reduce.removeEventListener('change', sync)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [])

  return (
    <svg ref={wave} className={styles.wave} viewBox="0 0 1900 365" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={id + '-deep'} gradientUnits="userSpaceOnUse" x1="0" y1="42" x2="0" y2="281">
          <stop stopColor="#0a3654" />
          <stop offset=".26" stopColor="#205773" />
          <stop offset=".54" stopColor="#397894" />
          <stop offset="1" stopColor="#a1d5e6" />
        </linearGradient>
        <linearGradient id={id + '-white'} gradientUnits="userSpaceOnUse" x1="0" y1="94" x2="0" y2="311">
          <stop stopColor="#f8fbfc" />
          <stop offset=".65" stopColor="#f1f9fc" />
          <stop offset="1" stopColor="#c4e4ef" />
        </linearGradient>
        <linearGradient id={id + '-blue'} gradientUnits="userSpaceOnUse" x1="0" y1="125" x2="0" y2="335">
          <stop stopColor="#a9dced" />
          <stop offset="1" stopColor="#cbe8f5" />
        </linearGradient>
        <linearGradient id={id + '-light'} gradientUnits="userSpaceOnUse" x1="0" y1="181" x2="0" y2="364">
          <stop stopColor="#d8eef7" />
          <stop offset=".93" stopColor="#e7f4fb" />
        </linearGradient>
      </defs>
      <path fill={`url(#${id}-deep)`} />
      <path fill={`url(#${id}-white)`} />
      <path fill={`url(#${id}-blue)`} />
      <path fill={`url(#${id}-light)`} />
    </svg>
  )
}
