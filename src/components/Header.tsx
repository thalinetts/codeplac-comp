import type { CSSProperties } from 'react'
import type { Page } from '../data/challenges'
import type { Session } from '../services/types'
import { Brand } from './Brand'

export function Header({
  page,
  setPage,
  session,
  onLogout,
}: {
  page: Page
  setPage: (page: Page) => void
  session: Session | null
  onLogout: () => void
}) {
  const items: { page: Page; label: string }[] = [
    { page: 'challenges', label: 'Desafios' },
    { page: 'ranking', label: 'Ranking' },
    session?.role === 'admin'
      ? { page: 'admin', label: 'Painel' }
      : { page: 'submit', label: 'Enviar código' },
  ]
  const userName = session ? (session.role === 'team' ? session.teamName : session.name) : null

  return (
    <header className="site-header">
      <div className="header-pill">
        <Brand />
        <nav aria-label="Navegação principal">
          {items.map((item, index) => (
            <button
              key={item.page}
              className={page === item.page ? 'active' : ''}
              aria-current={page === item.page ? 'page' : undefined}
              style={{ '--i': index } as CSSProperties}
              onClick={() => setPage(item.page)}
            >
              {item.label}
            </button>
          ))}
        </nav>
        <div className="auth-area">
          {userName && <span className="user-chip">{userName}</span>}
          {session ? (
            <button className="auth-btn" onClick={onLogout}>
              Sair
            </button>
          ) : (
            <button className={`auth-btn ${page === 'login' ? 'active' : ''}`} onClick={() => setPage('login')}>
              Entrar
            </button>
          )}
        </div>
      </div>
    </header>
  )
}
