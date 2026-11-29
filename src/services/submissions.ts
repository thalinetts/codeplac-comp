/**
 * Camada de integração com o backend.
 *
 * É o ÚNICO arquivo que a pessoa responsável pelo backend precisa ajustar.
 * Contrato esperado: veja BACKEND.md na raiz do projeto.
 *
 * Enquanto VITE_API_URL não estiver definido (.env), o envio é simulado
 * para que o front continue funcionando em desenvolvimento.
 */

export type Language = 'C' | 'Java'

export type SubmissionPayload = {
  teamName: string
  leaderName: string
  challengeId: string // ex.: 'soma-de-matrizes' (ids em src/data/challenges.ts)
  language: Language
  code: string
  fileName?: string // nome do arquivo, se o código veio de upload
}

export type SubmissionResult = {
  id?: string // identificador da submissão, se o backend devolver
}

const API_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '')

export async function submitSolution(payload: SubmissionPayload): Promise<SubmissionResult> {
  // Modo simulado (sem backend configurado)
  if (!API_URL) {
    await new Promise((resolve) => setTimeout(resolve, 1100))
    return {}
  }

  let response: Response
  try {
    response = await fetch(`${API_URL}/submissions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
  } catch {
    throw new Error('Sem conexão com o servidor. Verifique sua internet e tente novamente.')
  }

  if (!response.ok) {
    // Se o backend devolver { "message": "..." }, essa mensagem é exibida ao usuário.
    const body = await response.json().catch(() => null)
    throw new Error(body?.message ?? 'Não foi possível enviar sua solução. Tente novamente.')
  }

  return (await response.json().catch(() => ({}))) as SubmissionResult
}
