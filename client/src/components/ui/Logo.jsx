import { Link } from 'react-router-dom'

// Mark: a white map pin on a navy square. Pure SVG, no image files.
export function LogoMark({ size = 30 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="logo-mark">
      <rect width="32" height="32" rx="8" fill="var(--navy-600)" />
      <path d="M16 6.5c-4.3 0-7.6 3.3-7.6 7.4 0 5.3 6.2 10.4 7 11 .4.3.8.3 1.2 0 .8-.6 7-5.7 7-11 0-4.1-3.3-7.4-7.6-7.4zm0 10.3a2.9 2.9 0 1 1 0-5.8 2.9 2.9 0 0 1 0 5.8z" fill="#fff" />
    </svg>
  )
}

export default function Logo({ to = '/', inverse = false }) {
  return (
    <Link to={to} className={`logo ${inverse ? 'logo-inverse' : ''}`} aria-label="OnCall home">
      <LogoMark />
      <span className="logo-word">OnCall</span>
    </Link>
  )
}
