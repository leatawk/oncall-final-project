// Average, number of reviews and how many gave each number of stars.
import { Star } from 'lucide-react'

export default function ReviewSummary({ summary }) {
  if (!summary?.count) return null
  return (
    <div className="review-summary">
      <div className="review-summary-score">
        <strong>{summary.average.toFixed(1)}</strong>
        <span className="review-stars" aria-hidden="true">
          {Array.from({ length: 5 }, (_, i) => (
            <Star key={i} size={18} fill={i < Math.round(summary.average) ? 'currentColor' : 'none'} />
          ))}
        </span>
        <span className="muted">{summary.count} review{summary.count === 1 ? '' : 's'}</span>
      </div>
      <ul className="review-bars" aria-label="Ratings by number of stars">
        {[5, 4, 3, 2, 1].map((n) => {
          const count = summary.distribution[n] ?? 0
          const pct = Math.round((count / summary.count) * 100)
          return (
            <li key={n}>
              <span>{n} star{n === 1 ? '' : 's'}</span>
              <span className="review-bar" aria-hidden="true"><span style={{ width: `${pct}%` }} /></span>
              <span className="muted">{count}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
