export type Language = 'C' | 'Java'

export type Team = { id: string; name: string; leader: string; createdAt: string }

/** O que o público vê de uma equipe (o nome do líder fica em segredo: é ele que identifica o envio). */
export type PublicTeam = { id: string; name: string }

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

/** Envio público, sem login: a equipe é reconhecida pelo nome completo do líder. */
export type SubmissionPayload = {
  teamId: string
  leader: string
  challengeId: string
  language: Language
  code: string
  fileName?: string
}

/** Só os avaliadores fazem login. */
export type Session = { role: 'admin'; token: string; adminId: string; name: string; email: string }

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

export type TeamInput = { name: string; leader: string }

export interface Api {
  // Avaliadores
  loginAdmin(email: string, password: string): Promise<Session>
  /** Recupera a sessão salva (ou null se expirou / não é avaliador). */
  restoreSession(): Promise<Session | null>
  logout(): Promise<void>

  // Público — não exige login
  getRanking(): Promise<RankingEntry[]>
  listPublicTeams(): Promise<PublicTeam[]>
  submitSolution(payload: SubmissionPayload): Promise<{ id: string }>

  // Somente avaliadores
  listTeams(session: Session): Promise<Team[]>
  createTeam(session: Session, input: TeamInput): Promise<Team>
  updateTeam(session: Session, teamId: string, input: TeamInput): Promise<Team>
  deleteTeam(session: Session, teamId: string): Promise<void>
  listSubmissions(session: Session): Promise<Submission[]>
  saveGrade(session: Session, submissionId: string, input: { score: number; comment: string }): Promise<void>

  /** Avisa quando algo mudou (tempo real). Retorna a função para cancelar. */
  subscribe(listener: () => void): () => void
}
