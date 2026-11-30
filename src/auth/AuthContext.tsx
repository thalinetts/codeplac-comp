import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { api } from '../services/api'
import type { Session } from '../services/types'

type AuthValue = {
  session: Session | null
  /** false enquanto confere se há uma sessão salva de avaliador. */
  ready: boolean
  loginAdmin: (email: string, password: string) => Promise<Session>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthValue | null>(null)

/** Só os avaliadores fazem login. As equipes enviam código sem conta. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let alive = true
    void api.restoreSession().then((restored) => {
      if (!alive) return
      setSession(restored)
      setReady(true)
    })
    return () => {
      alive = false
    }
  }, [])

  const loginAdmin = useCallback(async (email: string, password: string) => {
    const next = await api.loginAdmin(email, password)
    setSession(next)
    return next
  }, [])

  const logout = useCallback(async () => {
    setSession(null)
    await api.logout()
  }, [])

  const value = useMemo<AuthValue>(() => ({ session, ready, loginAdmin, logout }), [session, ready, loginAdmin, logout])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth precisa estar dentro de <AuthProvider>')
  return context
}
