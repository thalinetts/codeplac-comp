import { useState } from 'react'
import type { CSSProperties, PointerEvent } from 'react'
import type { Challenge } from '../data/challenges'
import { useInView } from '../hooks/useInView'
import { useReducedMotion } from '../hooks/useReducedMotion'
import { ArrowIcon, ChallengeIcon } from './Icons'

export function ChallengeCard({
  challenge,
  index,
  onSubmit,
}: {
  challenge: Challenge
  index: number
  onSubmit: (id: string) => void
}) {
  const [ref, visible] = useInView<HTMLElement>({ threshold: 0.12 })
  const reduced = useReducedMotion()
  const [open, setOpen] = useState(false)
  const detailsId = `enunciado-${challenge.id}`

  function handleMove(event: PointerEvent<HTMLElement>) {
    if (reduced || open || event.pointerType !== 'mouse') return
    const el = event.currentTarget
    const rect = el.getBoundingClientRect()
    const x = (event.clientX - rect.left) / rect.width
    const y = (event.clientY - rect.top) / rect.height
    el.style.setProperty('--mx', `${x * 100}%`)
    el.style.setProperty('--my', `${y * 100}%`)
    el.style.setProperty('--ry', `${(x - 0.5) * 4}deg`)
    el.style.setProperty('--rx', `${(0.5 - y) * 2.6}deg`)
  }

  function handleLeave(event: PointerEvent<HTMLElement>) {
    event.currentTarget.style.setProperty('--rx', '0deg')
    event.currentTarget.style.setProperty('--ry', '0deg')
  }

  return (
    <article
      ref={ref}
      className={`challenge-card ${visible ? 'is-visible' : ''}`}
      style={{ '--d': `${index * 120}ms` } as CSSProperties}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
    >
      <div className="corner corner-top" />
      <div className="corner corner-bottom" />
      <div className="challenge-icon">
        <ChallengeIcon name={challenge.icon} />
      </div>
      <div className="challenge-main">
        <div className="challenge-heading">
          <div>
            <span className="challenge-number">Desafio {challenge.number}</span>
            <h2>{challenge.title}</h2>
          </div>
          <span className={`difficulty difficulty-${challenge.difficulty.toLowerCase()}`}>
            {challenge.difficulty}
          </span>
        </div>
        <p>{challenge.description}</p>
        <button
          type="button"
          className="details-toggle"
          aria-expanded={open}
          aria-controls={detailsId}
          onClick={() => {
            setOpen((value) => !value)
            ref.current?.style.setProperty('--rx', '0deg')
            ref.current?.style.setProperty('--ry', '0deg')
          }}
        >
          {open ? 'Ocultar enunciado' : 'Ver enunciado completo'}
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="m4 6 4 4 4-4" />
          </svg>
        </button>
      </div>
      <div className="example">
        <span>Exemplo</span>
        <div className="example-grid">
          <div>
            <small>Entrada</small>
            <pre>{challenge.input}</pre>
          </div>
          <div>
            <small>Saída</small>
            <pre>{challenge.output}</pre>
          </div>
        </div>
      </div>
      <button className="outline-button" onClick={() => onSubmit(challenge.id)}>
        Enviar solução
        <ArrowIcon />
      </button>
      <div id={detailsId} className={`details ${open ? 'open' : ''}`} inert={!open}>
        <div className="details-inner">
          <div className="details-body">
            <section>
              <h3>Enunciado</h3>
              <p>{challenge.statement}</p>
            </section>
            <div className="details-cols">
              <section>
                <h3>Entrada</h3>
                <p>{challenge.inputFormat}</p>
              </section>
              <section>
                <h3>Saída</h3>
                <p>{challenge.outputFormat}</p>
              </section>
            </div>
            <section>
              <h3>Restrições</h3>
              <ul>
                {challenge.constraints.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
            {challenge.notes && (
              <section>
                <h3>Observações</h3>
                <ul>
                  {challenge.notes.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>
      </div>
    </article>
  )
}
