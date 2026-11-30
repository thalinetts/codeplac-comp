import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowIcon } from '../components/Icons'
import { Burst } from '../components/Burst'
import { PageIntro } from '../components/PageIntro'
import { Reveal } from '../components/Reveal'
import { challenges } from '../data/challenges'
import { useLive } from '../hooks/useLive'
import { EXTENSIONS, MAX_FILE_BYTES, checkCode, languageFromFile } from '../lib/codeRules'
import { api } from '../services/api'
import type { Language } from '../services/types'

type Status = 'idle' | 'sending' | 'sent' | 'error'

/** Envio público: sem login. A equipe é reconhecida pelo nome completo do líder. */
export function SubmitPage({ initialChallenge }: { initialChallenge: string }) {
  const teams = useLive(() => api.listPublicTeams())
  const [teamId, setTeamId] = useState('')
  const [leader, setLeader] = useState('')
  const [language, setLanguage] = useState<Language>('C')
  const [code, setCode] = useState('')
  const [fileName, setFileName] = useState('')
  const [challengeId, setChallengeId] = useState(initialChallenge)
  const [status, setStatus] = useState<Status>('idle')
  const [errorMessage, setErrorMessage] = useState('')
  const [burst, setBurst] = useState(0)
  const [dragging, setDragging] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const successRef = useRef<HTMLDivElement>(null)
  const lineCount = Math.max(12, code.split('\n').length)
  const lines = useMemo(() => Array.from({ length: lineCount }, (_, index) => index + 1), [lineCount])
  const teamList = teams.data ?? []
  const checks = useMemo(() => checkCode(language, code), [language, code])
  const firstProblem = checks.find((c) => !c.ok)

  function fail(message: string) {
    setErrorMessage(message)
    setStatus('error')
  }

  function chooseLanguage(next: Language) {
    setLanguage(next)
    // arquivo com extensão de outra linguagem deixa de valer
    if (fileName && languageFromFile(fileName) !== next) setFileName('')
  }

  useEffect(() => {
    if (status === 'sent') successRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [status])

  function handleFile(file?: File) {
    if (!file) return
    const fileLanguage = languageFromFile(file.name)
    if (!fileLanguage) return fail('Envie apenas arquivos .c ou .java.')
    if (file.size === 0) return fail('O arquivo está vazio.')
    if (file.size > MAX_FILE_BYTES) return fail('O arquivo passou de 100 KB. Envie só o código-fonte da solução.')
    const reader = new FileReader()
    reader.onload = () => {
      setCode(String(reader.result ?? ''))
      setFileName(file.name)
      setLanguage(fileLanguage) // a linguagem segue a extensão do arquivo
      setErrorMessage('')
      setStatus('idle')
    }
    reader.onerror = () => fail('Não foi possível ler o arquivo.')
    reader.readAsText(file)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (status === 'sending') return
    if (!teamId) return fail('Selecione a sua equipe.')
    if (firstProblem) return fail(firstProblem.message)
    if (fileName && languageFromFile(fileName) !== language) {
      return fail(`O arquivo ${fileName} não é ${EXTENSIONS[language]}. Troque o arquivo ou a linguagem.`)
    }
    setStatus('sending')
    setErrorMessage('')
    try {
      await api.submitSolution({ teamId, leader, challengeId, language, code, fileName: fileName || undefined })
      setStatus('sent')
      setBurst((value) => value + 1)
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Não foi possível enviar. Tente novamente.',
      )
      setStatus('error')
    }
  }

  return (
    <main>
      <PageIntro
        eyebrow="Área de submissão"
        title="Submissão de código"
        subtitle="Não precisa de login: escolha sua equipe, confirme o nome do líder, selecione o desafio e envie sua melhor solução."
      />
      <form className="submission-card" onSubmit={handleSubmit}>
        {teams.error && (
          <div className="error-message" role="alert">
            <span>!</span>
            {teams.error}
          </div>
        )}
        <Reveal delay={260}>
          <div className="form-heading">
            <span>01</span>
            <div>
              <h2>Dados da equipe</h2>
              <p>Escolha sua equipe e confirme com o nome completo do líder.</p>
            </div>
          </div>
          <div className="form-grid">
            <label>
              <span>Equipe</span>
              <div className="select-wrap">
                <select
                  name="teamId"
                  required
                  value={teamId}
                  onChange={(event) => setTeamId(event.target.value)}
                  disabled={teamList.length === 0}
                >
                  <option value="" disabled>
                    {teams.data === null ? 'Carregando equipes…' : teamList.length === 0 ? 'Nenhuma equipe cadastrada' : 'Selecione sua equipe'}
                  </option>
                  {teamList.map((team) => (
                    <option key={team.id} value={team.id}>
                      {team.name}
                    </option>
                  ))}
                </select>
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path d="m4 6 4 4 4-4" />
                </svg>
              </div>
            </label>
            <label>
              <span>Nome completo do líder</span>
              <input
                required
                name="leader"
                value={leader}
                onChange={(event) => setLeader(event.target.value)}
                autoComplete="off"
                placeholder="Como foi informado à organização"
              />
            </label>
            <label className="full-field">
              <span>Selecionar desafio</span>
              <div className="select-wrap">
                <select
                  name="challengeId"
                  required
                  value={challengeId}
                  onChange={(event) => setChallengeId(event.target.value)}
                >
                  {challenges.map((challenge) => (
                    <option key={challenge.id} value={challenge.id}>
                      Desafio {challenge.number} — {challenge.title}
                    </option>
                  ))}
                </select>
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path d="m4 6 4 4 4-4" />
                </svg>
              </div>
            </label>
          </div>
        </Reveal>

        <div className="form-divider" />

        <Reveal delay={80}>
          <div className="form-heading">
            <span>02</span>
            <div>
              <h2>Sua solução</h2>
              <p>Selecione a linguagem e cole seu código-fonte.</p>
            </div>
          </div>
          <fieldset className="language-field">
            <legend>Linguagem</legend>
            <div className="language-tabs">
              {(['C', 'Java'] as const).map((item) => (
                <button
                  key={item}
                  type="button"
                  className={language === item ? 'selected' : ''}
                  onClick={() => chooseLanguage(item)}
                >
                  <span>{item === 'C' ? 'C' : 'J'}</span>
                  {item}
                </button>
              ))}
            </div>
          </fieldset>
          <label className="code-label">
            <span>Código-fonte</span>
            <div className="code-editor">
              <div className="editor-bar">
                <span>
                  <i />
                  <i />
                  <i />
                </span>
                <strong key={language} className="swap">
                  solucao.{language === 'C' ? 'c' : 'java'}
                </strong>
                <em key={`${language}-tag`} className="swap">
                  {language}
                </em>
              </div>
              <div className="editor-body">
                <div className="line-numbers" aria-hidden="true">
                  {lines.map((line) => (
                    <span key={line}>{line}</span>
                  ))}
                </div>
                <textarea
                  required
                  value={code}
                  onChange={(event) => {
                    setCode(event.target.value)
                    if (status === 'error' || status === 'sent') setStatus('idle')
                  }}
                  spellCheck={false}
                  aria-label="Código-fonte"
                  placeholder={
                    language === 'C'
                      ? '#include <stdio.h>\n\nint main() {\n  // Escreva sua solução aqui\n  return 0;\n}'
                      : 'public class Main {\n  public static void main(String[] args) {\n    // Escreva sua solução aqui\n  }\n}'
                  }
                />
              </div>
            </div>
          </label>
          {code.trim() && (
            <ul className="code-checks" aria-label="Premissas do envio">
              {checks.map((check) => (
                <li key={check.id} className={check.ok ? 'ok' : 'bad'}>
                  <span aria-hidden="true">{check.ok ? '✓' : '✕'}</span>
                  {check.label}
                  <span className="sr-only">{check.ok ? ' — ok' : ` — ${check.message}`}</span>
                </li>
              ))}
            </ul>
          )}
          <div
            className={`upload-zone ${dragging ? 'dragging' : ''} ${fileName ? 'has-file' : ''}`}
            role="button"
            tabIndex={0}
            onClick={() => fileInput.current?.click()}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                fileInput.current?.click()
              }
            }}
            onDragEnter={() => setDragging(true)}
            onDragOver={(event) => {
              event.preventDefault()
              setDragging(true)
            }}
            onDragLeave={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false)
            }}
            onDrop={(event) => {
              event.preventDefault()
              setDragging(false)
              handleFile(event.dataTransfer.files[0])
            }}
          >
            <input
              ref={fileInput}
              type="file"
              accept=".c,.java"
              onChange={(event) => {
                handleFile(event.target.files?.[0])
                event.target.value = '' // permite escolher o mesmo arquivo de novo
              }}
            />
            <div className="upload-icon">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 16V4M8 8l4-4 4 4M5 14v5h14v-5" />
              </svg>
            </div>
            <div>
              <strong key={fileName} className="swap">
                {fileName || 'Prefere enviar um arquivo?'}
              </strong>
              <p>
                {fileName
                  ? 'Arquivo carregado. Clique para substituir.'
                  : dragging
                    ? 'Solte o arquivo aqui'
                    : 'Arraste ou clique para selecionar um .c ou .java (até 100 KB)'}
              </p>
            </div>
            <span className="optional">Opcional</span>
          </div>
        </Reveal>

        <Reveal delay={60}>
          <div className="submit-row">
            <p>Ao enviar, você confirma que o código é de autoria da sua equipe. Vale o último envio de cada desafio.</p>
            <div className="submit-action">
              <button
                className={`primary-button ${status === 'sending' ? 'is-sending' : ''}`}
                type="submit"
                disabled={status === 'sending'}
              >
                {status === 'sending' ? (
                  <>
                    <span className="spinner" aria-hidden="true" />
                    Enviando…
                  </>
                ) : (
                  <>
                    Enviar código
                    <ArrowIcon />
                  </>
                )}
              </button>
              <Burst trigger={burst} />
            </div>
          </div>
        </Reveal>

        {status === 'error' && (
          <div className="error-message" role="alert">
            <span>!</span>
            {errorMessage}
          </div>
        )}

        {status === 'sent' && (
          <div ref={successRef} className="success-message" role="status">
            <span>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path pathLength={1} d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            </span>
            Código enviado com sucesso. Boa sorte na competição!
          </div>
        )}
      </form>
    </main>
  )
}
