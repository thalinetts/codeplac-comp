import { useInView } from '../hooks/useInView'
import { Brand } from './Brand'

export function Footer() {
  const [ref, visible] = useInView<HTMLElement>({ threshold: 0.4, rootMargin: '0px' })
  return (
    <footer ref={ref} className={visible ? 'is-visible' : ''}>
      <Brand />
      <p>Competição de Programação &amp; Tecnologia</p>
      <span>© 2025 CODEPLAC</span>
    </footer>
  )
}
