import { ChallengeCard } from '../components/ChallengeCard'
import { PageIntro } from '../components/PageIntro'
import { challenges } from '../data/challenges'
import { useCountUp } from '../hooks/useCountUp'
import { useInView } from '../hooks/useInView'

export function ChallengesPage({ onSubmit }: { onSubmit: (id: string) => void }) {
  const [ref, visible] = useInView<HTMLElement>({ threshold: 0.05 })
  const count = useCountUp(challenges.length, visible, 900)

  return (
    <main>
      <PageIntro
        eyebrow="Arena CODEPLAC"
        title="Desafios da competição"
        subtitle="Escolha um desafio, desenvolva sua solução e mostre o potencial da sua equipe."
      />
      <section ref={ref} className="challenge-list" aria-label="Lista de desafios">
        <div className="section-label">
          <span>Problemas disponíveis</span>
          <span>{String(count).padStart(2, '0')} desafios</span>
        </div>
        {challenges.map((challenge, index) => (
          <ChallengeCard key={challenge.id} challenge={challenge} index={index} onSubmit={onSubmit} />
        ))}
      </section>
    </main>
  )
}
