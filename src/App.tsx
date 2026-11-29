import { useEffect, useRef, useState } from 'react'
import { AuthProvider, useAuth } from './auth/AuthContext'
import { CursorGlow } from './components/CursorGlow'
import { Footer } from './components/Footer'
import { Header } from './components/Header'
import { NetworkBackdrop } from './components/NetworkBackdrop'
import { ScrollEffects } from './components/ScrollEffects'
import { challenges } from './data/challenges'
import type { Page } from './data/challenges'
import { useReducedMotion } from './hooks/useReducedMotion'
import { AdminPage } from './pages/AdminPage'
import { ChallengesPage } from './pages/ChallengesPage'
import { LoginPage } from './pages/LoginPage'
import { RankingPage } from './pages/RankingPage'
import { SubmitPage } from './pages/SubmitPage'

export default function App() {
  return (
    <AuthProvider>
      <Shell />
    </AuthProvider>
  )
}

function Shell() {
  const { session, logout } = useAuth()
  const [loginRole, setLoginRole] = useState<'team' | 'admin'>('team')
  const [page, setPage] = useState<Page>('challenges') // página renderizada
  const [nav, setNav] = useState<Page>('challenges') // item destacado no menu
  const [leaving, setLeaving] = useState(false)
  const [selectedChallenge, setSelectedChallenge] = useState(challenges[0].id)
  const timer = useRef<number | null>(null)
  const reduced = useReducedMotion()

  function navigate(next: Page) {
    if (timer.current) window.clearTimeout(timer.current)
    setNav(next)
    if (next === page && !leaving) {
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    setLeaving(true)
    timer.current = window.setTimeout(
      () => {
        setPage(next)
        setLeaving(false)
        window.scrollTo({ top: 0 })
      },
      reduced ? 0 : 240,
    )
  }

  function handleLogout() {
    logout()
    navigate('challenges')
  }

  function goLogin(role: 'team' | 'admin' = 'team') {
    setLoginRole(role)
    navigate('login')
  }

  function submitChallenge(id: string) {
    setSelectedChallenge(id)
    navigate('submit')
  }

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current)
    },
    [],
  )

  // Efeito de ondulação (ripple) nos botões
  useEffect(() => {
    if (reduced) return
    const onPointerDown = (event: PointerEvent) => {
      const button = (event.target as HTMLElement | null)?.closest<HTMLButtonElement>(
        '.outline-button, .primary-button, .language-tabs button',
      )
      if (!button || button.disabled) return
      const rect = button.getBoundingClientRect()
      const size = Math.max(rect.width, rect.height) * 2
      const ripple = document.createElement('span')
      ripple.className = 'ripple'
      ripple.style.width = ripple.style.height = `${size}px`
      ripple.style.left = `${event.clientX - rect.left - size / 2}px`
      ripple.style.top = `${event.clientY - rect.top - size / 2}px`
      button.appendChild(ripple)
      ripple.addEventListener('animationend', () => ripple.remove())
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [reduced])

  return (
    <div className="app-shell">
      <ScrollEffects />
      <CursorGlow />
      <div className="ambient ambient-cyan" />
      <div className="ambient ambient-purple" />
      <NetworkBackdrop />
      <Header page={nav} setPage={(next) => (next === 'login' ? goLogin() : navigate(next))} session={session} onLogout={handleLogout} />
      <div key={page} className={`page-view ${leaving ? 'leaving' : ''}`}>
        {page === 'challenges' && <ChallengesPage onSubmit={submitChallenge} />}
        {page === 'ranking' && <RankingPage />}
        {page === 'submit' && <SubmitPage initialChallenge={selectedChallenge} onNeedLogin={() => goLogin('team')} />}
        {page === 'login' && (
          <LoginPage
            key={loginRole}
            initialRole={loginRole}
            onDone={(role) => navigate(role === 'admin' ? 'admin' : 'submit')}
          />
        )}
        {page === 'admin' &&
          (session?.role === 'admin' ? (
            <AdminPage session={session} />
          ) : (
            <LoginPage key="admin-gate" initialRole="admin" onDone={(role) => navigate(role === 'admin' ? 'admin' : 'submit')} />
          ))}
      </div>
      <Footer />
    </div>
  )
}
