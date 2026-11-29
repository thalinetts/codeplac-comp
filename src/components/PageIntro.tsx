import { useScramble } from '../hooks/useScramble'

export function PageIntro({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow: string
  title: string
  subtitle: string
}) {
  const scrambled = useScramble(eyebrow)
  return (
    <section className="page-intro">
      <div className="eyebrow" aria-label={eyebrow}>
        <i />
        <span aria-hidden="true">{scrambled}</span>
        <i />
      </div>
      <h1>{title}</h1>
      <p>{subtitle}</p>
    </section>
  )
}
