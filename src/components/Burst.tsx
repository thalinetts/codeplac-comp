import type { CSSProperties } from 'react'

const PARTICLES = Array.from({ length: 18 }, (_, i) => {
  const angle = (i / 18) * Math.PI * 2 + (i % 2 ? 0.18 : 0)
  const distance = 62 + (i % 3) * 24
  return {
    dx: Math.cos(angle) * distance,
    dy: Math.sin(angle) * distance,
    color: i % 2 ? '#00e5ff' : '#b65cff',
  }
})

/** Explosão de partículas ciano/roxo; reinicia sempre que `trigger` muda. */
export function Burst({ trigger }: { trigger: number }) {
  if (!trigger) return null
  return (
    <span key={trigger} className="burst" aria-hidden="true">
      {PARTICLES.map((p, i) => (
        <i
          key={i}
          style={{ '--dx': `${p.dx}px`, '--dy': `${p.dy}px`, '--c': p.color } as CSSProperties}
        />
      ))}
    </span>
  )
}
