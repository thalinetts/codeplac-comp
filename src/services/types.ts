export type Language = 'C' | 'Java'

export type Team = { id: string; name: string; leader: string; createdAt: string }

export type Grade = {
  evaluatorId: string
  evaluatorName: string
  score: number // 0 a 10
  comment: string
  gradedAt: string
}

export type Submission = {
  id: string
  teamId: string
  teamName: string
  challengeId: string
  language: Language
  code: string
  fileName?: string
  submittedAt: string
  grades: Grade[] // uma nota por avaliador
}

/** A equipe NÃO é enviada: o backend a identifica pelo token da sessão. */
export type SubmissionPayload = {
  challengeId: string
  language: Language
  code: string
  fileName?: string
}

export type Session =
  | { role: 'team'; token: string; teamId: string; teamName: string; leader: string }
  | { role: 'admin'; token: string; adminId: string; name: string }

export type RankingChallenge = {
  challengeId: string
  average: number | null // média das notas dos avaliadores (null = sem nota)
  grades: number // quantas notas já foram lançadas (0, 1 ou 2)
}

export type RankingEntry = {
  position: number
  teamId: string
  teamName: string
  total: number // soma das médias de cada desafio
  partial: boolean // true se existe envio ainda sem as 2 notas
  submitted: number // quantos desafios a equipe já enviou
  challenges: RankingChallenge[]
}

export type CreatedTeam = { team: Team; accessCode: string }

export interface Api {
  loginTeam(name: string, accessCode: string): Promise<Session>
  loginAdmin(username: string, password: string): Promise<Session>

  /** Público — não exige login. */
  getRanking(): Promise<RankingEntry[]>

  // Somente admin
  listTeams(session: Session): Promise<Team[]>
  createTeam(session: Session, input: { name: string; leader: string }): Promise<CreatedTeam>
  resetTeamCode(session: Session, teamId: string): Promise<{ accessCode: string }>
  deleteTeam(session: Session, teamId: string): Promise<void>
  listSubmissions(session: Session): Promise<Submission[]>
  saveGrade(
    session: Session,
    submissionId: string,
    input: { score: number; comment: string },
  ): Promise<Submission>

  // Somente equipe
  submitSolution(session: Session, payload: SubmissionPayload): Promise<{ id: string }>

  /** Avisa quando algo mudou (tempo real). Retorna a função para cancelar. */
  subscribe(listener: () => void): () => void
}
