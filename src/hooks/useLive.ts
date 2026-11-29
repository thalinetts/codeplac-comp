import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../services/api'

/** Carrega dados e recarrega sozinho sempre que o backend avisa que algo mudou. */
export function useLive<T>(load: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')
  const loadRef = useRef(load)
  loadRef.current = load

  const refresh = useCallback(async () => {
    try {
      setData(await loadRef.current())
      setError('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível carregar os dados.')
    }
  }, [])

  useEffect(() => {
    void refresh()
    return api.subscribe(() => void refresh())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refresh, ...deps])

  return { data, error, refresh }
}
