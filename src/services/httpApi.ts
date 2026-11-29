/**
 * API REAL — implementa a interface `Api` falando com o backend.
 * Endpoints e formatos: veja BACKEND.md.
 */
import type { Api, Session } from './types'

const POLL_MS = 4000 // intervalo de atualização do "tempo real"; troque por SSE/WebSocket se preferir

export function createHttpApi(baseUrl: string): Api {
  async function request<T>(
    path: string,
    { method = 'GET', body, session }: { method?: string; body?: unknown; session?: Session } = {},
  ): Promise<T> {
    let response: Response
    try {
      response = await fetch(`${baseUrl}${path}`, {
        method,
        headers: {
          ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
          ...(session ? { Authorization: `Bearer ${session.token}` } : {}),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      })
    } catch {
      throw new Error('Sem conexão com o servidor. Verifique sua internet e tente novamente.')
    }
    if (!response.ok) {
      const data = await response.json().catch(() => null)
      throw new Error(data?.message ?? 'Não foi possível concluir a ação. Tente novamente.')
    }
    return (response.status === 204 ? undefined : await response.json().catch(() => undefined)) as T
  }

  return {
    loginTeam: (name, accessCode) => request('/auth/team', { method: 'POST', body: { name, accessCode } }),
    loginAdmin: (username, password) => request('/auth/admin', { method: 'POST', body: { username, password } }),
    getRanking: () => request('/ranking'),
    listTeams: (session) => request('/teams', { session }),
    createTeam: (session, input) => request('/teams', { method: 'POST', body: input, session }),
    resetTeamCode: (session, teamId) => request(`/teams/${teamId}/reset-code`, { method: 'POST', session }),
    deleteTeam: (session, teamId) => request(`/teams/${teamId}`, { method: 'DELETE', session }),
    listSubmissions: (session) => request('/submissions', { session }),
    saveGrade: (session, submissionId, input) =>
      request(`/submissions/${submissionId}/grade`, { method: 'PUT', body: input, session }),
    submitSolution: (session, payload) => request('/submissions', { method: 'POST', body: payload, session }),
    subscribe(listener) {
      const id = window.setInterval(() => {
        if (!document.hidden) listener()
      }, POLL_MS)
      return () => window.clearInterval(id)
    },
  }
}
