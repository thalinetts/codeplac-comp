import type { Challenge } from '../data/challenges'

export function ArrowIcon() {
  return (
    <svg viewBox="0 0 18 18" aria-hidden="true">
      <path d="M3.5 9h10M9.5 5l4 4-4 4" />
    </svg>
  )
}

export function ChallengeIcon({ name }: { name: Challenge['icon'] }) {
  if (name === 'matrix') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path pathLength={1} d="M7 5H4v14h3M17 5h3v14h-3" />
        <path pathLength={1} d="M9.5 9.5h.01M14.5 9.5h.01M9.5 14.5h.01M14.5 14.5h.01" />
      </svg>
    )
  }
  if (name === 'layers') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path pathLength={1} d="M12 4l8 4.5-8 4.5-8-4.5L12 4z" />
        <path pathLength={1} d="M4 12.5l8 4.5 8-4.5M4 16.5l8 4.5 8-4.5" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path pathLength={1} d="M5 17a10 10 0 0 1 14 0M8 14a6 6 0 0 1 8 0M11 11a2 2 0 0 1 2 0" />
      <circle pathLength={1} cx="12" cy="19" r="1" />
    </svg>
  )
}
