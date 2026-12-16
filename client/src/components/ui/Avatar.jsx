import { initials } from '../../utils/format.js'

// Initials in one of four tints (blue, teal, lavender, light blue), always the same for the same name.
// eslint-disable-next-line react-refresh/only-export-components
export function toneOf(name = '') {
  let sum = 0
  for (const ch of name) sum += ch.charCodeAt(0)
  return sum % 4
}

export default function Avatar({ name, size = 'md' }) {
  const tone = toneOf(name)
  return (
    <span className={`avatar avatar-${size} ${tone ? `avatar-tone-${tone}` : ''}`} aria-hidden="true">
      {initials(name) || '?'}
    </span>
  )
}
