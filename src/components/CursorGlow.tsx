import { useEffect, useRef } from 'react'
import { useReducedMotion } from '../hooks/useReducedMotion'

/** Brilho suave ciano/roxo que acompanha o mouse (apenas em dispositivos com ponteiro preciso). */
export function CursorGlow() {
  const ref = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion()

  useEffect(() => {
    const element = ref.current
    if (!element || reduced || !window.matchMedia('(pointer: fine)').matches) return
    let tx = window.innerWidth / 2
    let ty = window.innerHeight / 3
    let x = tx
    let y = ty
    let raf = 0

    const loop = () => {
      x += (tx - x) * 0.09
      y += (ty - y) * 0.09
      element.style.transform = `translate3d(${x - 260}px, ${y - 260}px, 0)`
      raf = requestAnimationFrame(loop)
    }
    const onMove = (event: PointerEvent) => {
      tx = event.clientX
      ty = event.clientY
      element.style.opacity = '1'
    }
    const onLeave = () => {
      element.style.opacity = '0'
    }

    raf = requestAnimationFrame(loop)
    window.addEventListener('pointermove', onMove, { passive: true })
    document.documentElement.addEventListener('pointerleave', onLeave)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onMove)
      document.documentElement.removeEventListener('pointerleave', onLeave)
    }
  }, [reduced])

  return <div ref={ref} className="cursor-glow" aria-hidden="true" />
}
