import { Loader2 } from 'lucide-react'

export default function Loading({ label = 'Loading' }) {
  return (
    <div className="loading" role="status">
      <Loader2 className="spin" size={20} aria-hidden="true" />
      <span>{label}…</span>
    </div>
  )
}

export function SkeletonCards({ count = 3 }) {
  return (
    <div className="skeleton-list" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="skeleton-card" />
      ))}
    </div>
  )
}
