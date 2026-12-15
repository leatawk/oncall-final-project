import { initials } from '../../utils/format.js'

// Initials avatar. Photos will replace it once providers can upload one.
export default function Avatar({ name, size = 'md' }) {
  return (
    <span className={`avatar avatar-${size}`} aria-hidden="true">
      {initials(name) || '?'}
    </span>
  )
}
