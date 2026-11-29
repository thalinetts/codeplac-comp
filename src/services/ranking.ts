import { challenges } from '../data/challenges'
import type { Grade, RankingEntry, Submission, Team } from './types'

export const MAX_SCORE = 10
export const EVALUATORS_REQUIRED = 2

export function average(grades: Grade[]): number | null {
  if (!grades.length) return null
  return grades.reduce((sum, g) => sum + g.score, 0) / grades.length
}

/**
 * Regras do ranking:
 *  - vale o ÚLTIMO envio de cada equipe em cada desafio;
 *  - nota do desafio = média das notas dos avaliadores (até 2);
 *  - total = soma das médias dos desafios (máximo = 10 × nº de desafios);
 *  - empate no total: quem enviou primeiro fica à frente.
 * O backend pode reaproveitar exatamente esta lógica.
 */
export function computeRanking(teams: Team[], submissions: Submission[]): RankingEntry[] {
  const latest = new Map<string, Submission>()
  for (const s of [...submissions].sort((a, b) => a.submittedAt.localeCompare(b.submittedAt))) {
    latest.set(`${s.teamId}:${s.challengeId}`, s)
  }

  const rows = teams.map((team) => {
    let lastActivity = 0
    let partial = false
    let submitted = 0
    const perChallenge = challenges.map((challenge) => {
      const sub = latest.get(`${team.id}:${challenge.id}`)
      if (!sub) return { challengeId: challenge.id, average: null, grades: 0 }
      submitted += 1
      lastActivity = Math.max(lastActivity, new Date(sub.submittedAt).getTime())
      if (sub.grades.length < EVALUATORS_REQUIRED) partial = true
      return { challengeId: challenge.id, average: average(sub.grades), grades: sub.grades.length }
    })
    const total = perChallenge.reduce((sum, c) => sum + (c.average ?? 0), 0)
    return { team, perChallenge, total: Math.round(total * 100) / 100, partial, submitted, lastActivity }
  })

  rows.sort(
    (a, b) =>
      b.total - a.total ||
      (a.lastActivity || Infinity) - (b.lastActivity || Infinity) ||
      a.team.name.localeCompare(b.team.name),
  )

  return rows.map((r, index) => ({
    position: index + 1,
    teamId: r.team.id,
    teamName: r.team.name,
    total: r.total,
    partial: r.partial,
    submitted: r.submitted,
    challenges: r.perChallenge,
  }))
}
