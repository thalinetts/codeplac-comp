/**
 * Premissas para aceitar um envio de código. O banco aplica as MESMAS regras
 * (public.validate_code em supabase/migrations/0002_code_rules.sql): se mudar
 * aqui, mude lá também.
 */
import type { Language } from '../services/types'

export const MAX_CODE_CHARS = 100_000
export const MAX_CODE_LINES = 3_000
export const MAX_FILE_BYTES = 100 * 1024
const MIN_CODE_CHARS = 20

export const EXTENSIONS: Record<Language, string> = { C: '.c', Java: '.java' }

export type CodeCheck = { id: string; label: string; ok: boolean; message: string }

// Remove comentários, strings e caracteres literais (para não contar o que está dentro deles)
const NOISE = /"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\/\*(?:[^*]|\*+[^*/])*\*+\/|\/\/[^\n]*/g
const stripNoise = (code: string) => code.replace(NOISE, ' ')
const compact = (code: string) => stripNoise(code).replace(/\s+/g, '')

const TEMPLATES: Record<Language, string> = {
  C: '#include<stdio.h>intmain(){return0;}',
  Java: 'publicclassMain{publicstaticvoidmain(String[]args){}}',
}

const count = (text: string, char: string) => text.split(char).length - 1

/** Lista de premissas, na mesma ordem em que o banco confere. */
export function checkCode(language: Language, code: string): CodeCheck[] {
  const clean = stripNoise(code)
  const other: Language = language === 'C' ? 'Java' : 'C'
  const looksOther =
    language === 'C'
      ? /\bpublic\s+class\b|\bSystem\s*\.\s*out\b|\bimport\s+java\./.test(clean)
      : /#\s*include\b/.test(clean)

  return [
    {
      id: 'text',
      label: 'Só texto (sem arquivo binário)',
      ok: !/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/.test(code),
      message: 'O conteúdo tem caracteres inválidos (parece um arquivo binário).',
    },
    {
      id: 'size',
      label: `Tamanho válido (até ${MAX_CODE_LINES.toLocaleString('pt-BR')} linhas)`,
      ok: code.length <= MAX_CODE_CHARS && count(code, '\n') < MAX_CODE_LINES && compact(code).length >= MIN_CODE_CHARS,
      message:
        compact(code).length < MIN_CODE_CHARS
          ? 'O código está muito curto para ser uma solução.'
          : `O código passou do limite de ${MAX_CODE_CHARS.toLocaleString('pt-BR')} caracteres ou ${MAX_CODE_LINES.toLocaleString('pt-BR')} linhas.`,
    },
    {
      id: 'template',
      label: 'Não é só o modelo do editor',
      ok: compact(code) !== TEMPLATES[language],
      message: 'Esse é só o modelo do editor. Escreva a sua solução.',
    },
    {
      id: 'language',
      label: `Código em ${language}`,
      ok: !looksOther,
      message: `Isso parece ${other}. Selecione a linguagem ${other} ou envie código ${language}.`,
    },
    {
      id: 'main',
      label: language === 'C' ? 'Tem a função main()' : 'Tem uma classe com public static void main',
      ok:
        language === 'C'
          ? /\bmain\s*\(/.test(clean)
          : /\bclass\s+[A-Za-z_$][\w$]*/.test(clean) && /\bstatic\s+void\s+main\s*\(/.test(clean),
      message:
        language === 'C'
          ? 'Código C precisa ter a função main().'
          : 'Código Java precisa ter uma classe com public static void main(String[] args).',
    },
    {
      id: 'balanced',
      label: 'Chaves { } e parênteses ( ) fechados',
      ok: count(clean, '{') === count(clean, '}') && count(clean, '(') === count(clean, ')'),
      message: 'As chaves { } ou os parênteses ( ) não estão fechados. Confira se o código está completo.',
    },
    {
      id: 'safe',
      label: 'Sem comandos do sistema',
      ok: !/\bsystem\s*\(|\bpopen\s*\(|\bfork\s*\(|\bexec(?:l|lp|le|v|vp|ve)\s*\(|\bRuntime\s*\.\s*getRuntime\b|\bProcessBuilder\b/.test(
        clean,
      ),
      message: 'O código usa comandos do sistema (system, exec, fork, ProcessBuilder…), que não são permitidos.',
    },
  ]
}

/** Primeiro problema encontrado, ou null se o código pode ser enviado. */
export function codeError(language: Language, code: string): string | null {
  return checkCode(language, code).find((c) => !c.ok)?.message ?? null
}

/** Linguagem pela extensão do arquivo (.c / .java), ou null se não for aceito. */
export function languageFromFile(name: string): Language | null {
  const lower = name.toLowerCase()
  if (lower.endsWith('.java')) return 'Java'
  if (lower.endsWith('.c')) return 'C'
  return null
}
