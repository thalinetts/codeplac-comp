/**
 * API REAL — implementa a interface `Api` usando o Supabase.
 * Banco, regras de acesso (RLS) e funções: supabase/migrations/. Passo a passo: SUPABASE.md.
 */
import { createClient } from '@supabase/supabase-js'
import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js'
import type { Api, Grade, Language, RankingEntry, Session, Submission, Team } from './types'

const POLL_MS = 5000 // ranking público: o visitante não recebe eventos em tempo real (RLS)

type TeamRow = { id: string; name: string; leader: string; created_at: string }
type GradeRow = { evaluator_id: string; evaluator_name: string; score: number | string; comment: string; graded_at: string }
type SubmissionRow = {
  id: string
  team_id: string
  challenge_id: string
  language: Language
  code: string
  file_name: string | null
  submitted_at: string
  teams: { name: string } | null
  grades: GradeRow[]
}

const toTeam = (r: TeamRow): Team => ({ id: r.id, name: r.name, leader: r.leader, createdAt: r.created_at })
const toGrade = (g: GradeRow): Grade => ({
  evaluatorId: g.evaluator_id,
  evaluatorName: g.evaluator_name,
  score: Number(g.score),
  comment: g.comment,
  gradedAt: g.graded_at,
})

/** Traduz erros do Postgres/PostgREST para mensagens legíveis. */
function fail(error: PostgrestError | { message: string; code?: string }): never {
  const code = 'code' in error ? error.code : undefined
  if (code === '23505') throw new Error('Já existe uma equipe com esse nome.')
  if (code === '42501') throw new Error('Acesso restrito aos avaliadores. Entre novamente.')
  if (code === '23514') throw new Error('Algum campo está fora do formato permitido.')
  if (/fetch|network/i.test(error.message)) {
    throw new Error('Sem conexão com o servidor. Verifique sua internet e tente novamente.')
  }
  throw new Error(error.message || 'Não foi possível concluir a ação. Tente novamente.')
}

export function createSupabaseApi(url: string, key: string): Api {
  const db: SupabaseClient = createClient(url, key, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: 'codeplac:auth' },
  })

  async function toSession(): Promise<Session | null> {
    const { data } = await db.auth.getSession()
    const auth = data.session
    if (!auth) return null
    const { data: admin, error } = await db.from('admins').select('name').eq('user_id', auth.user.id).maybeSingle()
    if (error) fail(error)
    if (!admin) return null
    return { role: 'admin', token: auth.access_token, adminId: auth.user.id, name: admin.name, email: auth.user.email ?? '' }
  }

  return {
    async loginAdmin(email, password) {
      const { error } = await db.auth.signInWithPassword({ email: email.trim(), password })
      if (error) {
        if (/invalid login credentials/i.test(error.message)) throw new Error('E-mail ou senha incorretos.')
        if (/email not confirmed/i.test(error.message)) throw new Error('E-mail ainda não confirmado no Supabase.')
        fail(error)
      }
      const session = await toSession()
      if (!session) {
        await db.auth.signOut()
        throw new Error('Esta conta não tem acesso de avaliador.')
      }
      return session
    },

    restoreSession: () => toSession().catch(() => null),

    async logout() {
      await db.auth.signOut()
    },

    async getRanking() {
      const { data, error } = await db.rpc('get_ranking')
      if (error) fail(error)
      return (data ?? []) as RankingEntry[]
    },

    async listPublicTeams() {
      const { data, error } = await db.rpc('list_teams_public')
      if (error) fail(error)
      return (data ?? []) as { id: string; name: string }[]
    },

    async submitSolution(p) {
      const { data, error } = await db.rpc('submit_solution', {
        p_team_id: p.teamId,
        p_leader: p.leader,
        p_challenge_id: p.challengeId,
        p_language: p.language,
        p_code: p.code,
        p_file_name: p.fileName ?? null,
      })
      if (error) fail(error)
      return { id: data as string }
    },

    async listTeams() {
      const { data, error } = await db.from('teams').select('id, name, leader, created_at').order('name')
      if (error) fail(error)
      return (data as TeamRow[]).map(toTeam)
    },

    async createTeam(_session, { name, leader }) {
      if (!name.trim() || !leader.trim()) throw new Error('Informe o nome da equipe e o nome completo do líder.')
      const { data, error } = await db.from('teams').insert({ name, leader }).select().single()
      if (error) fail(error)
      return toTeam(data as TeamRow)
    },

    async updateTeam(_session, teamId, { name, leader }) {
      if (!name.trim() || !leader.trim()) throw new Error('Informe o nome da equipe e o nome completo do líder.')
      const { data, error } = await db.from('teams').update({ name, leader }).eq('id', teamId).select().single()
      if (error) fail(error)
      return toTeam(data as TeamRow)
    },

    async deleteTeam(_session, teamId) {
      const { error } = await db.from('teams').delete().eq('id', teamId)
      if (error) fail(error)
    },

    async listSubmissions() {
      const { data, error } = await db
        .from('submissions')
        .select(
          'id, team_id, challenge_id, language, code, file_name, submitted_at, teams(name), grades(evaluator_id, evaluator_name, score, comment, graded_at)',
        )
        .order('submitted_at', { ascending: false })
      if (error) fail(error)
      return (data as unknown as SubmissionRow[]).map(
        (r): Submission => ({
          id: r.id,
          teamId: r.team_id,
          teamName: r.teams?.name ?? '—',
          challengeId: r.challenge_id,
          language: r.language,
          code: r.code,
          fileName: r.file_name ?? undefined,
          submittedAt: r.submitted_at,
          grades: (r.grades ?? []).map(toGrade),
        }),
      )
    },

    async saveGrade(session, submissionId, { score, comment }) {
      // O banco carimba o avaliador pela sessão (trigger), mesmo que o front mande outro id.
      const { error } = await db
        .from('grades')
        .upsert({ submission_id: submissionId, evaluator_id: session.adminId, score, comment }, { onConflict: 'submission_id,evaluator_id' })
      if (error) fail(error)
    },

    subscribe(listener) {
      let active = true
      // Visitantes: consulta periódica. Avaliadores: eventos em tempo real (o RLS filtra).
      const poll = window.setInterval(() => {
        if (!document.hidden) listener()
      }, POLL_MS)
      const channel = db
        .channel(`codeplac-${Math.random().toString(36).slice(2)}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'teams' }, () => active && listener())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'submissions' }, () => active && listener())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'grades' }, () => active && listener())
      void db.auth.getSession().then(({ data }) => {
        if (active && data.session) channel.subscribe()
      })
      return () => {
        active = false
        window.clearInterval(poll)
        void db.removeChannel(channel)
      }
    },
  }
}
