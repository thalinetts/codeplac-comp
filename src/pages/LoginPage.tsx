import { useState } from 'react'
import type { FormEvent } from 'react'
import { useAuth } from '../auth/AuthContext'
import { ArrowIcon } from '../components/Icons'
import { PageIntro } from '../components/PageIntro'
import { isDemoMode } from '../services/api'
import { DEMO_ADMINS } from '../services/localApi'

/** Login exclusivo dos avaliadores. As equipes enviam código sem conta. */
export function LoginPage({ onDone }: { onDone: () => void }) {
  const { loginAdmin } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await loginAdmin(email, password)
      onDone()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível entrar. Tente novamente.')
      setBusy(false)
    }
  }

  return (
    <main>
      <PageIntro
        eyebrow="Acesso restrito"
        title="Área dos avaliadores"
        subtitle="Entre com o e-mail e a senha de avaliador para cadastrar equipes, ler os códigos recebidos e lançar notas. Equipes não precisam de login para enviar código."
      />
      <form className="submission-card login-card" onSubmit={handleSubmit}>
        <div className="form-grid one">
          <label>
            <span>E-mail</span>
            <input
              required
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="username"
              placeholder="avaliador@exemplo.com"
            />
          </label>
          <label>
            <span>Senha</span>
            <input
              required
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              placeholder="••••••••"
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
          <p>Acesso restrito aos avaliadores da competição.</p>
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
            <strong>Modo demonstração (Supabase não configurado)</strong>
            <p>
              Avaliadores de teste:{' '}
              {DEMO_ADMINS.map((a) => (
                <code key={a.email}>
                  {a.email} / {a.password}
                </code>
              ))}
            </p>
          </div>
        )}
      </form>
    </main>
  )
}
