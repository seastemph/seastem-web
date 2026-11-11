import { useLayoutEffect, useRef } from 'react'

// Progressive enhancement: content stays readable without observation or motion.
export default function useServicesReveal() {
  const rootRef = useRef(null)

  useLayoutEffect(() => {
    const root = rootRef.current
    const targets = [...root.querySelectorAll('[data-services-reveal]')]
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let observer

    function show(target, immediate = false) {
      target.dataset.revealState = immediate ? 'static' : 'visible'
      observer?.unobserve(target)
    }

    function showAll() {
      targets.forEach(target => show(target, true))
    }

    function onMotionChange() {
      if (motion.matches) showAll()
    }

    function onFocus(event) {
      const target = event.target.closest('[data-services-reveal]')
      if (target) show(target, true)
    }

    if (motion.matches || !window.IntersectionObserver) {
      showAll()
    } else {
      observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) show(entry.target)
        })
      }, { threshold: .12, rootMargin: '0px 0px -24px 0px' })

      targets.forEach(target => {
        if (target.dataset.revealState === 'visible' || target.dataset.revealState === 'static') return
        target.dataset.revealState = 'pending'
        observer.observe(target)
      })
    }

    root.addEventListener('focusin', onFocus)
    motion.addEventListener('change', onMotionChange)
    return () => {
      observer?.disconnect()
      root.removeEventListener('focusin', onFocus)
      motion.removeEventListener('change', onMotionChange)
    }
  }, [])

  return rootRef
}
