export function Brand() {
  return (
    <button
      className="brand"
      aria-label="CODEPLAC — voltar ao topo"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
    >
      <img src="/assets/codeplac-logo.png" alt="CODEPLAC" />
    </button>
  )
}
