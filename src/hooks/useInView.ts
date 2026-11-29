import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from './useReducedMotion'

type Options = { threshold?: number; rootMargin?: string }

/** Retorna [ref, visível]. Fica `true` (e permanece) assim que o elemento entra na tela. */
export function useInView<T extends Element = HTMLElement>({
  threshold = 0.15,
  rootMargin = '0px 0px -6% 0px',
}: Options = {}) {
  const ref = useRef<T>(null)
  const reduced = useReducedMotion()
  const [seen, setSeen] = useState(false)

  useEffect(() => {
    const element = ref.current
    if (!element || seen) return
    if (typeof IntersectionObserver === 'undefined') {
      setSeen(true)
      return
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setSeen(true)
          observer.disconnect()
        }
      },
      { threshold, rootMargin },
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [seen, threshold, rootMargin])

  return [ref, seen || reduced] as const
}
