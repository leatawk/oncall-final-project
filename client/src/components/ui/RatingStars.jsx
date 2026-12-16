// Average rating with five stars and the number of reviews (or "New on OnCall" before any review).
import Stars from './Stars.jsx'

export default function RatingStars({ average, count, compact = false, size = 16 }) {
  if (!count) return <span className="rating rating-new">New on OnCall</span>
  const label = `Rated ${average.toFixed(1)} out of 5 from ${count} review${count === 1 ? '' : 's'}`
  return (
    <span className="rating" aria-label={label} title={label}>
      <Stars value={average} size={size} />
      <strong>{average.toFixed(1)}</strong>
      <span className="rating-count">({count}{compact ? '' : count === 1 ? ' review' : ' reviews'})</span>
    </span>
  )
}
