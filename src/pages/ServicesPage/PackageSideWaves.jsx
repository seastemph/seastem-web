import { useEffect, useId, useRef } from 'react'
import leftWave from '../../assets/packages/wave-left.png'
import rightWave from '../../assets/packages/wave-right.png'
import styles from './PackageSideWaves.module.css'

const period = 360

// A repeating sine field bends the original PNG as it travels down the image.
// The neutral strip keeps the artwork attached to the outer edge of the page.
function displacementMap(side) {
  const stops = Array.from({ length: 33 }, (_, index) => {
    const red = Math.round(128 + 115 * Math.sin(index / 32 * Math.PI * 2))
    return `<stop offset="${index / 32}" stop-color="rgb(${red},128,128)"/>`
  }).join('')
  const [start, end] = side === 'left' ? [32, 112] : [309, 229]
  return 'data:image/svg+xml,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="1080" viewBox="0 0 360 1080">
      <defs>
        <linearGradient id="flow" x1="0" y1="0" x2="0" y2="${period}" gradientUnits="userSpaceOnUse" spreadMethod="repeat">${stops}</linearGradient>
        <linearGradient id="anchor" x1="${start}" x2="${end}" gradientUnits="userSpaceOnUse">
          <stop stop-color="#808080"/><stop offset="1" stop-color="#808080" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <path d="M0 0H360V1080H0Z" fill="url(#flow)"/>
      <path d="M0 0H360V1080H0Z" fill="url(#anchor)"/>
    </svg>`,
  )
}

const waves = [
  { side: 'left', src: leftWave, imageWidth: 574, x: 0, viewX: 0, duration: '10s', begin: '-1s', map: displacementMap('left') },
  { side: 'right', src: rightWave, imageWidth: 573, x: -296, viewX: -17, duration: '12s', begin: '-6s', map: displacementMap('right') },
]

export default function PackageSideWaves() {
  const ref = useRef(null)
  const id = useId()

  useEffect(() => {
    const container = ref.current
    const svgs = [...container.querySelectorAll('svg')]
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const canAnimate = svgs.every(svg => typeof svg.pauseAnimations === 'function')
    let visible = typeof IntersectionObserver !== 'function'

    function syncMotion() {
      const animate = canAnimate && !motion.matches
      const running = animate && visible && !document.hidden
      container.dataset.motion = animate ? (running ? 'running' : 'paused') : 'static'
      for (const svg of svgs) {
        if (running) svg.unpauseAnimations()
        else svg.pauseAnimations?.()
      }
    }

    const observer = typeof IntersectionObserver === 'function'
      ? new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; syncMotion() })
      : null
    observer?.observe(container)
    motion.addEventListener('change', syncMotion)
    document.addEventListener('visibilitychange', syncMotion)
    syncMotion()
    return () => {
      observer?.disconnect()
      motion.removeEventListener('change', syncMotion)
      document.removeEventListener('visibilitychange', syncMotion)
    }
  }, [])

  return (
    <div className={styles.waves} ref={ref} aria-hidden="true">
      {waves.map(({ side, src, imageWidth, x, viewX, duration, begin, map }) => {
        const filterId = `${id}-${side}-flow`
        return (
          <svg key={side} className={styles[side]} viewBox={`${viewX} -16 294 586`}
            width="294" height="586" focusable="false" data-package-side-wave={side}>
            <defs>
              <filter id={filterId} filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse"
                x={viewX} y="-16" width="294" height="586" colorInterpolationFilters="sRGB">
                <feImage href={map} x="-32" y={-period - 16} width="360" height="1080"
                  preserveAspectRatio="none" result="flow">
                  <animate attributeName="y" values={`${-period - 16};-16`} dur={duration} begin={begin}
                    calcMode="linear" repeatCount="indefinite" />
                </feImage>
                <feDisplacementMap in="SourceGraphic" in2="flow" scale="22" xChannelSelector="R" yChannelSelector="G" />
              </filter>
            </defs>
            <g className={styles.surface} style={{ '--wave-filter': `url(#${filterId})` }}>
              {/* ViewBox removes only transparent padding; the source files stay untouched. */}
              <image href={src} x={x} y="-186" width={imageWidth} height="1177" />
            </g>
          </svg>
        )
      })}
    </div>
  )
}
