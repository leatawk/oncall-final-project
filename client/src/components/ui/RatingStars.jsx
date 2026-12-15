import { Star } from 'lucide-react'

export default function RatingStars({ average, count, compact = false }) {
  if (!count) return <span className="rating rating-new">New on OnCall</span>
  const label = `Rated ${average.toFixed(1)} out of 5 from ${count} review${count === 1 ? '' : 's'}`
  return (
    <span className="rating" aria-label={label} title={label}>
      <Star size={16} className="rating-star" fill="currentColor" aria-hidden="true" />
      <strong>{average.toFixed(1)}</strong>
      <span className="rating-count">({count}{compact ? '' : count === 1 ? ' review' : ' reviews'})</span>
    </span>
  )
}
