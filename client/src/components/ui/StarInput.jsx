// Choosing 1 to 5 stars: a group of radio buttons, so it works with the keyboard too.
import { Star } from 'lucide-react'

const WORDS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent']

export default function StarInput({ value, onChange, name = 'rating' }) {
  return (
    <div className="star-input" role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <label key={n} className={`star-option ${n <= value ? 'is-on' : ''}`} title={`${n} star${n === 1 ? '' : 's'}: ${WORDS[n]}`}>
          <input type="radio" name={name} value={n} checked={value === n} onChange={() => onChange(n)} />
          <Star size={32} fill={n <= value ? 'currentColor' : 'none'} aria-hidden="true" />
          <span className="visually-hidden">{n} star{n === 1 ? '' : 's'}</span>
        </label>
      ))}
      <span className="star-word" aria-live="polite">{value ? WORDS[value] : 'Choose a rating'}</span>
    </div>
  )
}
