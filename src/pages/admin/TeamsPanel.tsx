import { useState } from 'react'
import type { FormEvent } from 'react'
import { formatDate } from '../../lib/format'
import { api } from '../../services/api'
import type { Session, Submission, Team } from '../../services/types'

export function TeamsPanel({
  session,
  teams,
  submissions,
  onChanged,
}: {
  session: Session
  teams: Team[]
  submissions: Submission[]
  onChanged: () => void
}) {
  const [name, setName] = useState('')
  const [leader, setLeader] = useState('')
  const [editing, setEditing] = useState<Team | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await action()
      onChanged()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível concluir a ação.')
    } finally {
      setBusy(false)
    }
  }

  function resetForm() {
    setEditing(null)
    setName('')
    setLeader('')
  }

  function startEdit(team: Team) {
    setEditing(team)
    setName(team.name)
    setLeader(team.leader)
    setError('')
    setNotice('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void run(async () => {
      if (editing) {
        const team = await api.updateTeam(session, editing.id, { name, leader })
        setNotice(`Equipe ${team.name} atualizada.`)
      } else {
        const team = await api.createTeam(session, { name, leader })
        setNotice(`Equipe ${team.name} cadastrada. Para enviar código, ela escolhe o nome na lista e digita: ${team.leader}.`)
      }
      resetForm()
    })
  }

  return (
    <div className="admin-stack">
      <form className="panel" onSubmit={handleSubmit}>
        <h2>{editing ? `Editar equipe ${editing.name}` : 'Cadastrar equipe'}</h2>
        <p className="panel-sub">
          O nome completo do líder funciona como a senha da equipe: no envio de código ela escolhe o nome na lista e digita o
          nome do líder (sem diferenciar acentos nem maiúsculas). Não divulgue os nomes dos líderes.
        </p>
        <div className="form-grid">
          <label>
            <span>Nome da equipe</span>
            <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Byte Force" autoComplete="off" />
          </label>
          <label>
            <span>Nome completo do líder</span>
            <input
              required
              minLength={3}
              value={leader}
              onChange={(e) => setLeader(e.target.value)}
              placeholder="Ex.: Ana Beatriz Souza"
              autoComplete="off"
            />
          </label>
        </div>
        <div className="panel-actions">
          <button className="primary-button" type="submit" disabled={busy}>
            {busy ? 'Salvando…' : editing ? 'Salvar alterações' : 'Cadastrar equipe'}
          </button>
          {editing && (
            <button className="outline-button" type="button" disabled={busy} onClick={resetForm}>
              Cancelar
            </button>
          )}
        </div>
      </form>

      {error && (
        <div className="error-message" role="alert">
          <span>!</span>
          {error}
        </div>
      )}

      {notice && (
        <div className="success-message" role="status">
          <span>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path pathLength={1} d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          </span>
          {notice}
        </div>
      )}

      <section className="panel">
        <h2>Equipes cadastradas ({teams.length})</h2>
        {teams.length === 0 ? (
          <p className="empty-note">Nenhuma equipe ainda. Cadastre a primeira acima.</p>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Equipe</th>
                  <th>Líder</th>
                  <th>Envios</th>
                  <th>Cadastro</th>
                  <th aria-label="Ações" />
                </tr>
              </thead>
              <tbody>
                {teams.map((team) => (
                  <tr key={team.id}>
                    <td>{team.name}</td>
                    <td>{team.leader}</td>
                    <td>{submissions.filter((s) => s.teamId === team.id).length}</td>
                    <td>{formatDate(team.createdAt)}</td>
                    <td className="row-actions">
                      <button type="button" className="mini-button" disabled={busy} onClick={() => startEdit(team)}>
                        Editar
                      </button>
                      <button
                        type="button"
                        className="mini-button danger"
                        disabled={busy}
                        onClick={() =>
                          window.confirm(`Excluir a equipe ${team.name} e todos os envios dela? Isso não pode ser desfeito.`) &&
                          void run(async () => {
                            await api.deleteTeam(session, team.id)
                            if (editing?.id === team.id) resetForm()
                          })
                        }
                      >
                        Excluir
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
