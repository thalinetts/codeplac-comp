import type { CSSProperties } from 'react'
import type { Page } from '../data/challenges'
import { Brand } from './Brand'

const ITEMS: { page: Page; label: string }[] = [
  { page: 'challenges', label: 'Desafios' },
  { page: 'submit', label: 'Enviar código' },
]

export function Header({ page, setPage }: { page: Page; setPage: (page: Page) => void }) {
  return (
    <header className="site-header">
      <div className="header-pill">
        <Brand />
        <nav aria-label="Navegação principal">
          {ITEMS.map((item, index) => (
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
      </div>
    </header>
  )
}
