import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { api } from '../services/api'
import type { Session } from '../services/types'

const KEY = 'codeplac:session'

type AuthValue = {
  session: Session | null
  loginTeam: (name: string, accessCode: string) => Promise<Session>
  loginAdmin: (username: string, password: string) => Promise<Session>
  logout: () => void
}

const AuthContext = createContext<AuthValue | null>(null)

function readStored(): Session | null {
  try {
    const raw = sessionStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as Session) : null
  } catch {
    return null
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(readStored)

  const store = useCallback((next: Session | null) => {
    setSession(next)
    try {
      if (next) sessionStorage.setItem(KEY, JSON.stringify(next))
      else sessionStorage.removeItem(KEY)
    } catch {
      /* armazenamento indisponível: a sessão vale só até recarregar */
    }
    return next
  }, [])

  const value = useMemo<AuthValue>(
    () => ({
      session,
      loginTeam: async (name, code) => store(await api.loginTeam(name, code)) as Session,
      loginAdmin: async (user, pass) => store(await api.loginAdmin(user, pass)) as Session,
      logout: () => void store(null),
    }),
    [session, store],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth precisa estar dentro de <AuthProvider>')
  return context
}
