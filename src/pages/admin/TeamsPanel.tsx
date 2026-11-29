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
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [issued, setIssued] = useState<{ team: string; code: string } | null>(null)
  const [copied, setCopied] = useState(false)

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError('')
    try {
      await action()
      onChanged()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível concluir a ação.')
    } finally {
      setBusy(false)
    }
  }

  function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void run(async () => {
      const created = await api.createTeam(session, { name, leader })
      setIssued({ team: created.team.name, code: created.accessCode })
      setCopied(false)
      setName('')
      setLeader('')
    })
  }

  function copy(code: string) {
    void navigator.clipboard?.writeText(code).then(() => setCopied(true))
  }

  return (
    <div className="admin-stack">
      <form className="panel" onSubmit={handleCreate}>
        <h2>Cadastrar equipe</h2>
        <p className="panel-sub">Depois de cadastrar, entregue à equipe o código de acesso gerado.</p>
        <div className="form-grid">
          <label>
            <span>Nome da equipe</span>
            <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Byte Force" autoComplete="off" />
          </label>
          <label>
            <span>Nome do líder</span>
            <input required value={leader} onChange={(e) => setLeader(e.target.value)} placeholder="Nome completo" autoComplete="off" />
          </label>
        </div>
        <div className="panel-actions">
          <button className="primary-button" type="submit" disabled={busy}>
            {busy ? 'Salvando…' : 'Cadastrar equipe'}
          </button>
        </div>
      </form>

      {error && (
        <div className="error-message" role="alert">
          <span>!</span>
          {error}
        </div>
      )}

      {issued && (
        <div className="issued-box" role="status">
          <div>
            <small>Código de acesso da equipe {issued.team}</small>
            <strong>{issued.code}</strong>
            <p>Anote agora: ele não será mostrado de novo. Se perder, gere um novo código na lista abaixo.</p>
          </div>
          <button type="button" className="outline-button" onClick={() => copy(issued.code)}>
            {copied ? 'Copiado!' : 'Copiar código'}
          </button>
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
                      <button
                        type="button"
                        className="mini-button"
                        disabled={busy}
                        onClick={() =>
                          window.confirm(`Gerar um novo código para ${team.name}? O código antigo deixa de funcionar.`) &&
                          void run(async () => {
                            const { accessCode } = await api.resetTeamCode(session, team.id)
                            setIssued({ team: team.name, code: accessCode })
                            setCopied(false)
                          })
                        }
                      >
                        Novo código
                      </button>
                      <button
                        type="button"
                        className="mini-button danger"
                        disabled={busy}
                        onClick={() =>
                          window.confirm(`Excluir a equipe ${team.name} e todos os envios dela? Isso não pode ser desfeito.`) &&
                          void run(() => api.deleteTeam(session, team.id))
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
