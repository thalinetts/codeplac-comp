/**
 * API LOCAL (modo demonstração) — guarda tudo no localStorage do navegador.
 * Serve para desenvolver e testar o front sem o Supabase. NÃO é segura.
 * Em produção configure o Supabase (veja SUPABASE.md).
 * As regras aqui imitam as do banco (supabase/migrations/).
 */
import { challenges } from '../data/challenges'
import { codeError } from '../lib/codeRules'
import { MAX_SCORE, computeRanking } from './ranking'
import type { Api, Grade, Session, Submission, Team } from './types'

type DB = { teams: Team[]; submissions: Submission[] }

const KEY = 'codeplac:db'
const SESSION_KEY = 'codeplac:demo-session'
const ADMINS = [
  { id: 'adm1', email: 'avaliador1@demo.local', password: 'codeplac1', name: 'Avaliador 1' },
  { id: 'adm2', email: 'avaliador2@demo.local', password: 'codeplac2', name: 'Avaliador 2' },
]
export const DEMO_ADMINS = ADMINS.map(({ email, password, name }) => ({ email, password, name }))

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
    if (raw) {
      const db = JSON.parse(raw) as DB
      // dados antigos (versão com código de acesso) são descartados
      if (Array.isArray(db.teams) && Array.isArray(db.submissions)) return db
    }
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

const wait = () => new Promise((resolve) => setTimeout(resolve, 350))
const clean = (value: string) => value.trim().replace(/\s+/g, ' ')
/** Igual a public.normalize_name(): ignora acentos, caixa e espaços extras. */
export const normalizeName = (value: string) =>
  clean(value)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

function requireAdmin(session: Session) {
  if (session?.role !== 'admin') throw new Error('Acesso restrito aos avaliadores.')
  return session
}

function validateTeam(db: DB, name: string, leader: string, ignoreId?: string) {
  if (!clean(name) || !clean(leader)) throw new Error('Informe o nome da equipe e o nome completo do líder.')
  if (clean(leader).length < 3) throw new Error('Informe o nome completo do líder.')
  if (db.teams.some((t) => t.id !== ignoreId && clean(t.name).toLowerCase() === clean(name).toLowerCase())) {
    throw new Error('Já existe uma equipe com esse nome.')
  }
}

export const localApi: Api = {
  async loginAdmin(email, password) {
    await wait()
    const admin = ADMINS.find((a) => a.email === email.trim().toLowerCase() && a.password === password)
    if (!admin) throw new Error('E-mail ou senha incorretos.')
    const session: Session = { role: 'admin', token: `local-${admin.id}`, adminId: admin.id, name: admin.name, email: admin.email }
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session))
    return session
  },

  async restoreSession() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY)
      return raw ? (JSON.parse(raw) as Session) : null
    } catch {
      return null
    }
  },

  async logout() {
    sessionStorage.removeItem(SESSION_KEY)
  },

  async getRanking() {
    const db = read()
    return computeRanking(db.teams, db.submissions)
  },

  async listPublicTeams() {
    return read()
      .teams.map(({ id, name }) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  },

  async submitSolution(payload) {
    await wait()
    const db = read()
    const team = db.teams.find((t) => t.id === payload.teamId)
    if (!team) throw new Error('Equipe não encontrada. Atualize a página e escolha a equipe novamente.')
    if (!normalizeName(payload.leader)) throw new Error('Informe o nome completo do líder da equipe.')
    if (normalizeName(payload.leader) !== normalizeName(team.leader)) {
      throw new Error(
        'O nome do líder não confere com o cadastro da equipe. Digite o nome completo, como foi informado à organização.',
      )
    }
    if (!challenges.some((c) => c.id === payload.challengeId)) throw new Error('Desafio inválido.')
    if (payload.language !== 'C' && payload.language !== 'Java') throw new Error('Linguagem inválida. Use C ou Java.')
    if (!payload.code.trim()) throw new Error('O código está vazio.')
    const problem = codeError(payload.language, payload.code)
    if (problem) throw new Error(problem)
    const recent = db.submissions.some(
      (s) => s.teamId === team.id && Date.now() - new Date(s.submittedAt).getTime() < 10000,
    )
    if (recent) throw new Error('Aguarde alguns segundos antes de enviar novamente.')

    const submission: Submission = {
      id: uid(),
      teamId: team.id,
      teamName: team.name,
      challengeId: payload.challengeId,
      language: payload.language,
      code: payload.code,
      fileName: payload.fileName,
      submittedAt: new Date().toISOString(),
      grades: [],
    }
    write({ ...db, submissions: [...db.submissions, submission] })
    return { id: submission.id }
  },

  async listTeams(session) {
    requireAdmin(session)
    return [...read().teams].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  },

  async createTeam(session, { name, leader }) {
    requireAdmin(session)
    await wait()
    const db = read()
    validateTeam(db, name, leader)
    const team: Team = { id: uid(), name: clean(name), leader: clean(leader), createdAt: new Date().toISOString() }
    write({ ...db, teams: [...db.teams, team] })
    return team
  },

  async updateTeam(session, teamId, { name, leader }) {
    requireAdmin(session)
    await wait()
    const db = read()
    const current = db.teams.find((t) => t.id === teamId)
    if (!current) throw new Error('Equipe não encontrada.')
    validateTeam(db, name, leader, teamId)
    const team: Team = { ...current, name: clean(name), leader: clean(leader) }
    write({
      teams: db.teams.map((t) => (t.id === teamId ? team : t)),
      submissions: db.submissions.map((s) => (s.teamId === teamId ? { ...s, teamName: team.name } : s)),
    })
    return team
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
    const teams: Team[] = names.map(([name, leader]) => ({ id: uid(), name, leader, createdAt: new Date().toISOString() }))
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
    return teams.map((t) => ({ name: t.name, leader: t.leader }))
  },
}
