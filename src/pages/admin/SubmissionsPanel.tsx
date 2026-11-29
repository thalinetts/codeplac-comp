import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { challenges } from '../../data/challenges'
import { formatDate, formatScore } from '../../lib/format'
import { api } from '../../services/api'
import { EVALUATORS_REQUIRED, MAX_SCORE, average } from '../../services/ranking'
import type { Session, Submission, Team } from '../../services/types'

type Admin = Extract<Session, { role: 'admin' }>

const challengeLabel = (id: string) => {
  const c = challenges.find((item) => item.id === id)
  return c ? `Desafio ${c.number} · ${c.title}` : id
}

export function SubmissionsPanel({
  session,
  teams,
  submissions,
  onChanged,
}: {
  session: Admin
  teams: Team[]
  submissions: Submission[]
  onChanged: () => void
}) {
  const [teamId, setTeamId] = useState('all')
  const [challengeId, setChallengeId] = useState('all')
  const [pendingOnly, setPendingOnly] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const latestIds = useMemo(() => {
    const map = new Map<string, Submission>()
    for (const s of [...submissions].sort((a, b) => a.submittedAt.localeCompare(b.submittedAt))) {
      map.set(`${s.teamId}:${s.challengeId}`, s)
    }
    return new Set([...map.values()].map((s) => s.id))
  }, [submissions])

  const mine = (s: Submission) => s.grades.find((g) => g.evaluatorId === session.adminId)

  const filtered = submissions.filter(
    (s) =>
      (teamId === 'all' || s.teamId === teamId) &&
      (challengeId === 'all' || s.challengeId === challengeId) &&
      (!pendingOnly || !mine(s)),
  )
  const selected = submissions.find((s) => s.id === selectedId) ?? null

  return (
    <div className="admin-stack">
      <div className="filters panel">
        <label>
          <span>Equipe</span>
          <select value={teamId} onChange={(e) => setTeamId(e.target.value)}>
            <option value="all">Todas as equipes</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Desafio</span>
          <select value={challengeId} onChange={(e) => setChallengeId(e.target.value)}>
            <option value="all">Todos os desafios</option>
            {challenges.map((c) => (
              <option key={c.id} value={c.id}>
                Desafio {c.number} — {c.title}
              </option>
            ))}
          </select>
        </label>
        <label className="check">
          <input type="checkbox" checked={pendingOnly} onChange={(e) => setPendingOnly(e.target.checked)} />
          <span>Só os que ainda não avaliei</span>
        </label>
      </div>

      <div className="admin-split">
        <div className="sub-list" role="list" aria-label="Envios recebidos">
          {filtered.length === 0 && (
            <p className="empty-note">{submissions.length === 0 ? 'Nenhum código recebido ainda.' : 'Nenhum envio com esses filtros.'}</p>
          )}
          {filtered.map((s) => {
            const own = mine(s)
            const complete = s.grades.length >= EVALUATORS_REQUIRED
            return (
              <button
                key={s.id}
                type="button"
                role="listitem"
                className={`sub-item ${s.id === selectedId ? 'active' : ''}`}
                onClick={() => setSelectedId(s.id)}
              >
                <strong>{s.teamName}</strong>
                <span>{challengeLabel(s.challengeId)}</span>
                <span className="sub-meta">
                  {s.language} · {formatDate(s.submittedAt)}
                </span>
                <span className="sub-tags">
                  <em className={`status-chip ${complete ? 'ok' : 'warn'}`}>
                    {s.grades.length}/{EVALUATORS_REQUIRED} notas
                  </em>
                  <em className={`status-chip ${own ? 'ok' : 'muted'}`}>{own ? `Sua nota: ${formatScore(own.score)}` : 'Sem sua nota'}</em>
                  {!latestIds.has(s.id) && <em className="status-chip muted">envio antigo</em>}
                </span>
              </button>
            )
          })}
        </div>

        <div className="sub-detail">
          {selected ? (
            <SubmissionDetail
              key={selected.id}
              session={session}
              submission={selected}
              isLatest={latestIds.has(selected.id)}
              onSaved={onChanged}
            />
          ) : (
            <p className="empty-note">Selecione um envio à esquerda para ler o código e lançar sua nota.</p>
          )}
        </div>
      </div>
    </div>
  )
}

function SubmissionDetail({
  session,
  submission,
  isLatest,
  onSaved,
}: {
  session: Admin
  submission: Submission
  isLatest: boolean
  onSaved: () => void
}) {
  const own = submission.grades.find((g) => g.evaluatorId === session.adminId)
  const [score, setScore] = useState(own ? String(own.score) : '')
  const [comment, setComment] = useState(own?.comment ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  const lines = submission.code.split('\n')
  const complete = submission.grades.length >= EVALUATORS_REQUIRED
  const avg = average(submission.grades)

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const value = Number(score.replace(',', '.'))
    if (!Number.isFinite(value) || value < 0 || value > MAX_SCORE) {
      setError(`Informe uma nota entre 0 e ${MAX_SCORE}.`)
      return
    }
    setBusy(true)
    setError('')
    setSaved(false)
    try {
      await api.saveGrade(session, submission.id, { score: value, comment })
      setSaved(true)
      onSaved()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível salvar a nota.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="detail-card">
      <header className="detail-head">
        <div>
          <h2>{submission.teamName}</h2>
          <p>
            {challengeLabel(submission.challengeId)} · {submission.language} · {formatDate(submission.submittedAt)}
            {submission.fileName ? ` · ${submission.fileName}` : ''}
          </p>
        </div>
        {!isLatest && <em className="status-chip muted">envio antigo (não conta no ranking)</em>}
      </header>

      <div className="code-editor">
        <div className="editor-bar">
          <span>
            <i />
            <i />
            <i />
          </span>
          <strong>solucao.{submission.language === 'C' ? 'c' : 'java'}</strong>
          <em>{submission.language}</em>
        </div>
        <div className="editor-body view">
          <div className="line-numbers" aria-hidden="true">
            {lines.map((_, i) => (
              <span key={i}>{i + 1}</span>
            ))}
          </div>
          <pre className="code-view" tabIndex={0}>
            {submission.code}
          </pre>
        </div>
      </div>

      <form className="grade-form" onSubmit={handleSave}>
        <h3>Sua avaliação ({session.name})</h3>
        <div className="grade-fields">
          <label>
            <span>Nota (0 a {MAX_SCORE})</span>
            <input
              required
              inputMode="decimal"
              value={score}
              onChange={(e) => setScore(e.target.value)}
              placeholder="Ex.: 8,5"
              autoComplete="off"
            />
          </label>
          <label className="grow">
            <span>Comentário (opcional)</span>
            <input value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Observações sobre a solução" autoComplete="off" />
          </label>
        </div>
        <div className="panel-actions">
          <button className="primary-button" type="submit" disabled={busy}>
            {busy ? 'Salvando…' : own ? 'Atualizar nota' : 'Salvar nota'}
          </button>
        </div>
        {error && (
          <div className="error-message" role="alert">
            <span>!</span>
            {error}
          </div>
        )}
        {saved && (
          <div className="success-message" role="status">
            <span>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path pathLength={1} d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            </span>
            Nota salva.
          </div>
        )}
      </form>

      <div className="result-box">
        {complete ? (
          <>
            <p>
              Média final: <strong>{formatScore(avg)}</strong>
            </p>
            <ul>
              {submission.grades.map((g) => (
                <li key={g.evaluatorId}>
                  {g.evaluatorName}: <strong>{formatScore(g.score)}</strong>
                  {g.comment ? ` — ${g.comment}` : ''}
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p>
            {own
              ? 'Aguardando o outro avaliador para fechar a média.'
              : submission.grades.length > 0
                ? 'O outro avaliador já avaliou. Lance sua nota para fechar a média.'
                : 'Ainda sem notas. A média é calculada quando os dois avaliadores lançarem a nota.'}
          </p>
        )}
      </div>
    </div>
  )
}
