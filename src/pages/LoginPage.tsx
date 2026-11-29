import { useState } from 'react'
import type { FormEvent } from 'react'
import { useAuth } from '../auth/AuthContext'
import { ArrowIcon } from '../components/Icons'
import { PageIntro } from '../components/PageIntro'
import { isDemoMode } from '../services/api'
import { DEMO_ADMINS } from '../services/localApi'

type Role = 'team' | 'admin'

export function LoginPage({
  initialRole = 'team',
  onDone,
}: {
  initialRole?: Role
  onDone: (role: Role) => void
}) {
  const { loginTeam, loginAdmin } = useAuth()
  const [role, setRole] = useState<Role>(initialRole)
  const [name, setName] = useState('')
  const [secret, setSecret] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      if (role === 'team') await loginTeam(name, secret)
      else await loginAdmin(name, secret)
      onDone(role)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível entrar. Tente novamente.')
      setBusy(false)
    }
  }

  function switchRole(next: Role) {
    setRole(next)
    setName('')
    setSecret('')
    setError('')
  }

  return (
    <main>
      <PageIntro
        eyebrow="Acesso"
        title="Entrar na plataforma"
        subtitle="Equipes entram com o nome e o código recebido da organização. A administração entra com usuário e senha."
      />
      <form className="submission-card login-card" onSubmit={handleSubmit}>
        <fieldset className="language-field">
          <legend>Tipo de acesso</legend>
          <div className="language-tabs">
            <button type="button" className={role === 'team' ? 'selected' : ''} onClick={() => switchRole('team')}>
              <span>E</span>
              Equipe
            </button>
            <button type="button" className={role === 'admin' ? 'selected' : ''} onClick={() => switchRole('admin')}>
              <span>A</span>
              Administração
            </button>
          </div>
        </fieldset>

        <div className="form-grid one">
          <label>
            <span>{role === 'team' ? 'Nome da equipe' : 'Usuário'}</span>
            <input
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
              autoComplete={role === 'team' ? 'off' : 'username'}
              placeholder={role === 'team' ? 'Ex.: Byte Force' : 'Seu usuário'}
            />
          </label>
          <label>
            <span>{role === 'team' ? 'Código de acesso' : 'Senha'}</span>
            <input
              required
              type={role === 'team' ? 'text' : 'password'}
              value={secret}
              onChange={(event) => setSecret(role === 'team' ? event.target.value.toUpperCase() : event.target.value)}
              autoComplete={role === 'team' ? 'off' : 'current-password'}
              autoCapitalize={role === 'team' ? 'characters' : 'none'}
              spellCheck={false}
              placeholder={role === 'team' ? 'Ex.: K7M2QX' : '••••••••'}
            />
          </label>
        </div>

        {error && (
          <div className="error-message" role="alert">
            <span>!</span>
            {error}
          </div>
        )}

        <div className="submit-row">
          <p>{role === 'team' ? 'Não tem o código? Peça à organização da competição.' : 'Acesso restrito aos avaliadores.'}</p>
          <div className="submit-action">
            <button className={`primary-button ${busy ? 'is-sending' : ''}`} type="submit" disabled={busy}>
              {busy ? (
                <>
                  <span className="spinner" aria-hidden="true" />
                  Entrando…
                </>
              ) : (
                <>
                  Entrar
                  <ArrowIcon />
                </>
              )}
            </button>
          </div>
        </div>

        {isDemoMode && (
          <div className="demo-hint">
            <strong>Modo demonstração (sem backend)</strong>
            <p>
              Avaliadores de teste:{' '}
              {DEMO_ADMINS.map((a) => (
                <code key={a.username}>
                  {a.username} / {a.password}
                </code>
              ))}
              . As equipes são cadastradas no painel de administração.
            </p>
          </div>
        )}
      </form>
    </main>
  )
}
