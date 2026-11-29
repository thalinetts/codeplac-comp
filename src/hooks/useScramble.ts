import { useEffect, useState } from 'react'
import { useReducedMotion } from './useReducedMotion'

const GLYPHS = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789<>/{}#'

/** Efeito "decodificando": cada letra aparece após alguns frames de caracteres aleatórios. */
export function useScramble(text: string, delay = 250) {
  const reduced = useReducedMotion()
  const [output, setOutput] = useState(() => text.replace(/\S/g, '\u00a0'))

  useEffect(() => {
    if (reduced) return
    let frame = 0
    let interval = 0
    const lastFrame = text.length * 2 + 8
    const timeout = window.setTimeout(() => {
      interval = window.setInterval(() => {
        frame += 1
        setOutput(
          text
            .split('')
            .map((char, index) => {
              if (char === ' ') return ' '
              if (frame >= index * 2 + 8) return char
              return GLYPHS[Math.floor(Math.random() * GLYPHS.length)]
            })
            .join(''),
        )
        if (frame >= lastFrame) window.clearInterval(interval)
      }, 32)
    }, delay)
    return () => {
      window.clearTimeout(timeout)
      window.clearInterval(interval)
    }
  }, [text, delay, reduced])

  return reduced ? text : output
}
