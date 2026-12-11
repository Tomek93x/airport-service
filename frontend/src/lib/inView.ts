import { useEffect, useRef, useState } from 'react'

/**
 * true once the element has scrolled into view (and stays true). Drives the CSS reveal on
 * the home page instead of an animation library. Without IntersectionObserver (tests,
 * very old browsers) the content is simply shown.
 */
export function useInView<T extends Element>(rootMargin = '0px') {
  const ref = useRef<T>(null)
  const [inView, setInView] = useState(false)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    if (typeof IntersectionObserver === 'undefined') {
      queueMicrotask(() => setInView(true))
      return
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setInView(true)
          observer.disconnect()
        }
      },
      { rootMargin },
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [rootMargin])
  return [ref, inView] as const
}

/** Classes for a fade-and-rise reveal (the delay goes in style.transitionDelay). */
export function revealClasses(inView: boolean) {
  return inView
    ? 'opacity-100 translate-y-0 transition-[opacity,translate] duration-350 ease-out motion-reduce:transition-none'
    : 'opacity-0 translate-y-4 motion-reduce:translate-y-0'
}
