/**
 * API LOCAL (modo demonstração) — guarda tudo no localStorage do navegador.
 * Serve para desenvolver e testar o front sem backend. NÃO é segura:
 * senhas e códigos ficam visíveis no navegador. Em produção use a API real
 * (defina VITE_API_URL — veja BACKEND.md).
 */
import { challenges } from '../data/challenges'
import { MAX_SCORE, computeRanking } from './ranking'
import type { Api, Grade, Session, Submission, Team } from './types'

type StoredTeam = Team & { accessCode: string }
type DB = { teams: StoredTeam[]; submissions: Submission[] }

const KEY = 'codeplac:db'
const ADMINS = [
  { id: 'adm1', username: 'avaliador1', password: 'codeplac1', name: 'Avaliador 1' },
  { id: 'adm2', username: 'avaliador2', password: 'codeplac2', name: 'Avaliador 2' },
]
export const DEMO_ADMINS = ADMINS.map(({ username, password, name }) => ({ username, password, name }))

const listeners = new Set<() => void>()
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('codeplac') : null

function notify() {
  listeners.forEach((l) => l())
  channel?.postMessage('changed')
}
channel?.addEventListener('message', () => listeners.forEach((l) => l()))
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) listeners.forEach((l) => l())
  })
}

function read(): DB {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw) as DB
  } catch {
    /* dados corrompidos: recomeça vazio */
  }
  return { teams: [], submissions: [] }
}

function write(db: DB) {
  localStorage.setItem(KEY, JSON.stringify(db))
  notify()
}

function uid() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
}

function newCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = new Uint8Array(6)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('')
}

const wait = () => new Promise((resolve) => setTimeout(resolve, 350))
const norm = (value: string) => value.trim().toLowerCase()
const publicTeam = ({ accessCode: _code, ...team }: StoredTeam): Team => team

function requireAdmin(session: Session) {
  if (session.role !== 'admin') throw new Error('Acesso restrito à administração.')
  return session
}

export const localApi: Api = {
  async loginTeam(name, accessCode) {
    await wait()
    const team = read().teams.find((t) => norm(t.name) === norm(name))
    if (!team || team.accessCode !== accessCode.trim().toUpperCase()) {
      throw new Error('Equipe ou código de acesso incorretos.')
    }
    return { role: 'team', token: `local-${team.id}`, teamId: team.id, teamName: team.name, leader: team.leader }
  },

  async loginAdmin(username, password) {
    await wait()
    const admin = ADMINS.find((a) => a.username === norm(username) && a.password === password)
    if (!admin) throw new Error('Usuário ou senha incorretos.')
    return { role: 'admin', token: `local-${admin.id}`, adminId: admin.id, name: admin.name }
  },

  async getRanking() {
    const db = read()
    return computeRanking(db.teams.map(publicTeam), db.submissions)
  },

  async listTeams(session) {
    requireAdmin(session)
    return read().teams.map(publicTeam)
  },

  async createTeam(session, { name, leader }) {
    requireAdmin(session)
    await wait()
    const db = read()
    if (!name.trim() || !leader.trim()) throw new Error('Informe o nome da equipe e do líder.')
    if (db.teams.some((t) => norm(t.name) === norm(name))) throw new Error('Já existe uma equipe com esse nome.')
    const team: StoredTeam = {
      id: uid(),
      name: name.trim(),
      leader: leader.trim(),
      createdAt: new Date().toISOString(),
      accessCode: newCode(),
    }
    write({ ...db, teams: [...db.teams, team] })
    return { team: publicTeam(team), accessCode: team.accessCode }
  },

  async resetTeamCode(session, teamId) {
    requireAdmin(session)
    const db = read()
    const accessCode = newCode()
    write({ ...db, teams: db.teams.map((t) => (t.id === teamId ? { ...t, accessCode } : t)) })
    return { accessCode }
  },

  async deleteTeam(session, teamId) {
    requireAdmin(session)
    const db = read()
    write({
      teams: db.teams.filter((t) => t.id !== teamId),
      submissions: db.submissions.filter((s) => s.teamId !== teamId),
    })
  },

  async listSubmissions(session) {
    requireAdmin(session)
    return [...read().submissions].sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))
  },

  async saveGrade(session, submissionId, { score, comment }) {
    const admin = requireAdmin(session)
    if (!(score >= 0 && score <= MAX_SCORE)) throw new Error(`A nota deve estar entre 0 e ${MAX_SCORE}.`)
    const db = read()
    const target = db.submissions.find((s) => s.id === submissionId)
    if (!target) throw new Error('Envio não encontrado.')
    const grade: Grade = {
      evaluatorId: admin.adminId,
      evaluatorName: admin.name,
      score,
      comment: comment.trim(),
      gradedAt: new Date().toISOString(),
    }
    const updated: Submission = {
      ...target,
      grades: [...target.grades.filter((g) => g.evaluatorId !== grade.evaluatorId), grade],
    }
    write({ ...db, submissions: db.submissions.map((s) => (s.id === submissionId ? updated : s)) })
    return updated
  },

  async submitSolution(session, payload) {
    if (session.role !== 'team') throw new Error('Entre como equipe para enviar código.')
    await wait()
    const db = read()
    const team = db.teams.find((t) => t.id === session.teamId)
    if (!team) throw new Error('Equipe não encontrada. Entre novamente.')
    const submission: Submission = {
      id: uid(),
      teamId: team.id,
      teamName: team.name,
      ...payload,
      submittedAt: new Date().toISOString(),
      grades: [],
    }
    write({ ...db, submissions: [...db.submissions, submission] })
    return { id: submission.id }
  },

  subscribe(listener) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
}

/** Ferramentas só do modo demonstração. */
export const demoTools = {
  reset() {
    write({ teams: [], submissions: [] })
  },
  seed() {
    const names = [
      ['Byte Force', 'Ana Souza'],
      ['Null Pointers', 'Bruno Lima'],
      ['Stack Overflow Club', 'Carla Dias'],
      ['Segfault Squad', 'Diego Alves'],
      ['Loop Infinito', 'Elisa Rocha'],
    ]
    const teams: StoredTeam[] = names.map(([name, leader]) => ({
      id: uid(),
      name,
      leader,
      createdAt: new Date().toISOString(),
      accessCode: newCode(),
    }))
    const sample = '#include <stdio.h>\n\nint main() {\n  // solução de exemplo\n  return 0;\n}\n'
    const scores = [
      [10, 9, 8, 7, 6, 5, 4],
      [9, 9, 7],
      [8, 6, 6, 5],
      [10, 7],
      [6],
    ]
    const now = Date.now()
    const submissions: Submission[] = []
    teams.forEach((team, t) => {
      challenges.slice(0, [3, 3, 2, 2, 1][t]).forEach((challenge, c) => {
        const base = scores[t][c] ?? 5
        const grades: Grade[] = ADMINS.map((admin, i) => ({
          evaluatorId: admin.id,
          evaluatorName: admin.name,
          score: Math.max(0, Math.min(MAX_SCORE, base - (i === 1 ? 0.5 : 0))),
          comment: '',
          gradedAt: new Date().toISOString(),
        }))
        submissions.push({
          id: uid(),
          teamId: team.id,
          teamName: team.name,
          challengeId: challenge.id,
          language: c % 2 ? 'Java' : 'C',
          code: sample,
          submittedAt: new Date(now - (t * 3 + c + 1) * 600000).toISOString(),
          grades: t === 4 ? [grades[0]] : grades,
        })
      })
    })
    write({ teams, submissions })
    return teams.map((t) => ({ name: t.name, accessCode: t.accessCode }))
  },
}
