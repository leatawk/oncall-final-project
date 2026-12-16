// Five stars filled to the rating (halves shown as a partly filled star). Decorative: the
// number next to it is what screen readers read.
import { Star } from 'lucide-react'

export default function Stars({ value = 0, size = 18 }) {
  return (
    <span className="stars" aria-hidden="true" style={{ '--star-size': `${size}px` }}>
      {Array.from({ length: 5 }, (_, i) => {
        const fill = Math.max(0, Math.min(1, value - i))
        return (
          <span key={i} className="star">
            <Star size={size} className="star-empty" />
            {fill > 0 && (
              <span className="star-fill" style={{ width: `${Math.round(fill * 100)}%` }}>
                <Star size={size} fill="currentColor" />
              </span>
            )}
          </span>
        )
      })}
    </span>
  )
}
