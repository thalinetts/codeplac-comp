import { useState } from 'react'
import { PageIntro } from '../components/PageIntro'
import { useLive } from '../hooks/useLive'
import { api, isDemoMode } from '../services/api'
import { demoTools } from '../services/localApi'
import type { Session } from '../services/types'
import { SubmissionsPanel } from './admin/SubmissionsPanel'
import { TeamsPanel } from './admin/TeamsPanel'

type Admin = Extract<Session, { role: 'admin' }>

export function AdminPage({ session }: { session: Admin }) {
  const [tab, setTab] = useState<'submissions' | 'teams'>('submissions')
  const [demoInfo, setDemoInfo] = useState<{ name: string; accessCode: string }[] | null>(null)
  const teams = useLive(() => api.listTeams(session), [session.token])
  const subs = useLive(() => api.listSubmissions(session), [session.token])

  const refreshAll = () => {
    void teams.refresh()
    void subs.refresh()
  }
  const teamList = teams.data ?? []
  const submissions = subs.data ?? []
  const pending = submissions.filter((s) => !s.grades.some((g) => g.evaluatorId === session.adminId)).length
  const error = teams.error || subs.error

  return (
    <main className="admin-main">
      <PageIntro
        eyebrow={`Avaliador · ${session.name}`}
        title="Painel da administração"
        subtitle="Cadastre as equipes, leia os códigos recebidos e lance sua nota. A média dos dois avaliadores vai direto para o ranking."
      />

      <div className="stat-strip">
        <div>
          <strong>{teamList.length}</strong>
          <span>equipes</span>
        </div>
        <div>
          <strong>{submissions.length}</strong>
          <span>envios recebidos</span>
        </div>
        <div>
          <strong>{pending}</strong>
          <span>aguardando sua nota</span>
        </div>
      </div>

      <div className="language-tabs admin-tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'submissions'} className={tab === 'submissions' ? 'selected' : ''} onClick={() => setTab('submissions')}>
          Envios e avaliação
        </button>
        <button role="tab" aria-selected={tab === 'teams'} className={tab === 'teams' ? 'selected' : ''} onClick={() => setTab('teams')}>
          Equipes
        </button>
      </div>

      {error && (
        <div className="error-message" role="alert">
          <span>!</span>
          {error}
        </div>
      )}

      {tab === 'submissions' ? (
        <SubmissionsPanel session={session} teams={teamList} submissions={submissions} onChanged={refreshAll} />
      ) : (
        <TeamsPanel session={session} teams={teamList} submissions={submissions} onChanged={refreshAll} />
      )}

      {isDemoMode && (
        <section className="panel demo-box">
          <h2>Modo demonstração</h2>
          <p className="panel-sub">Sem backend configurado, os dados ficam só neste navegador. Use para testar o fluxo completo.</p>
          <div className="panel-actions">
            <button className="outline-button" type="button" onClick={() => setDemoInfo(demoTools.seed())}>
              Gerar dados de teste
            </button>
            <button
              className="outline-button"
              type="button"
              onClick={() => window.confirm('Apagar todas as equipes, envios e notas deste navegador?') && (demoTools.reset(), setDemoInfo(null))}
            >
              Apagar tudo
            </button>
          </div>
          {demoInfo && (
            <ul className="demo-codes">
              {demoInfo.map((t) => (
                <li key={t.name}>
                  {t.name}: <code>{t.accessCode}</code>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </main>
  )
}
