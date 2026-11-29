import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { PageIntro } from '../components/PageIntro'
import { challenges } from '../data/challenges'
import { useLive } from '../hooks/useLive'
import { formatScore, formatTotal } from '../lib/format'
import { api } from '../services/api'

const MEDALS = [
  { src: '/assets/frog-ouro.png', metal: 'ouro', place: '1º lugar' },
  { src: '/assets/frog-prata.png', metal: 'prata', place: '2º lugar' },
  { src: '/assets/frog-bronze.png', metal: 'bronze', place: '3º lugar' },
]

export function RankingPage() {
  const { data: ranking, error } = useLive(() => api.getRanking())
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null)
  const rows = useRef(new Map<string, HTMLElement>())
  const previous = useRef(new Map<string, { top: number; total: number }>())

  useEffect(() => {
    if (ranking) setUpdatedAt(new Date())
  }, [ranking])

  // Anima a troca de posições e destaca quem ganhou pontos (tempo real)
  useLayoutEffect(() => {
    if (!ranking) return
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    const next = new Map<string, { top: number; total: number }>()
    rows.current.forEach((el, id) => {
      const top = el.offsetTop
      const total = ranking.find((e) => e.teamId === id)?.total ?? 0
      const before = previous.current.get(id)
      if (before && !reduced) {
        if (before.top !== top) {
          el.animate(
            [{ transform: `translateY(${before.top - top}px)` }, { transform: 'translateY(0)' }],
            { duration: 650, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
          )
        }
        if (before.total !== total) {
          el.animate(
            [{ backgroundColor: 'rgba(0, 229, 255, 0.22)' }, { backgroundColor: 'rgba(0, 229, 255, 0)' }],
            { duration: 1800 },
          )
        }
      }
      next.set(id, { top, total })
    })
    previous.current = next
  }, [ranking])

  const medalists = (ranking ?? []).filter((e) => e.total > 0).slice(0, 3)
  const podium = [1, 0, 2].filter((i) => medalists[i]) // 2º, 1º, 3º

  return (
    <main>
      <PageIntro
        eyebrow="Placar geral"
        title="Ranking da competição"
        subtitle="A nota de cada desafio é a média dos dois avaliadores. A classificação atualiza sozinha, sem precisar recarregar."
      />

      <div className="rank-status">
        <span className="live">
          <i aria-hidden="true" />
          Ao vivo
        </span>
        {updatedAt && <span>Atualizado às {updatedAt.toLocaleTimeString('pt-BR')}</span>}
      </div>

      {error && (
        <div className="error-message" role="alert">
          <span>!</span>
          {error}
        </div>
      )}

      {ranking && podium.length > 0 && (
        <section className="podium" aria-label="Três primeiros colocados">
          {podium.map((i) => {
            const entry = medalists[i]
            const medal = MEDALS[i]
            return (
              <article key={entry.teamId} className={`podium-card podium-${medal.metal}`}>
                <img className="podium-frog" src={medal.src} alt={`Sapo ${medal.metal}`} />
                <span className="podium-place">{medal.place}</span>
                <h3>{entry.teamName}</h3>
                <strong className="podium-score">
                  {formatTotal(entry.total)} <small>pts</small>
                </strong>
                {entry.partial && <span className="status-chip warn">parcial</span>}
              </article>
            )
          })}
        </section>
      )}

      {ranking && ranking.length === 0 && (
        <p className="empty-note">Nenhuma equipe cadastrada ainda. O ranking aparece assim que a organização cadastrar as equipes.</p>
      )}

      {ranking && ranking.length > 0 && (
        <section className="rank-table" aria-label="Classificação completa">
          <div className="rank-head">
            <span>#</span>
            <span>Equipe</span>
            {challenges.map((c) => (
              <span key={c.id} className="rank-ch" title={c.title}>
                D{c.number}
              </span>
            ))}
            <span className="rank-total">Total</span>
          </div>
          {ranking.map((entry) => {
            const medal = entry.total > 0 ? MEDALS[entry.position - 1] : undefined
            return (
              <div
                key={entry.teamId}
                className={`rank-row ${medal ? `rank-${medal.metal}` : ''}`}
                ref={(el) => {
                  if (el) rows.current.set(entry.teamId, el)
                  else rows.current.delete(entry.teamId)
                }}
              >
                <span className="rank-pos">
                  {medal ? <img src={medal.src} alt={`Sapo ${medal.metal}`} /> : entry.position}
                </span>
                <span className="rank-team">
                  {entry.teamName}
                  {entry.partial && <em className="status-chip warn">parcial</em>}
                </span>
                {entry.challenges.map((c) => (
                  <span key={c.challengeId} className="rank-ch">
                    {formatScore(c.average)}
                  </span>
                ))}
                <strong className="rank-total">{formatTotal(entry.total)}</strong>
              </div>
            )
          })}
          <p className="rank-note">
            Vale o último envio de cada desafio. “Parcial” indica envio que ainda não recebeu as duas notas. Empate: quem enviou primeiro fica à frente.
          </p>
        </section>
      )}
    </main>
  )
}
