// Log in and sign up: the form on a card, next to a navy panel that says what OnCall is.
import { ShieldCheck, Star, MessageCircle } from 'lucide-react'

export default function AuthShell({ children }) {
  return (
    <main className="page auth-page">
      <div className="auth-layout">
        <aside className="auth-aside">
          <span className="auth-shape auth-shape-a" aria-hidden="true" />
          <span className="auth-shape auth-shape-b" aria-hidden="true" />
          <p className="auth-aside-title">Help for your home, car, pets and more, from approved businesses near you.</p>
          <ul className="auth-points">
            <li><ShieldCheck size={22} aria-hidden="true" /> Every business is checked before it is listed</li>
            <li><Star size={22} aria-hidden="true" /> Ratings and reviews from real customers</li>
            <li><MessageCircle size={22} aria-hidden="true" /> Chat with a business before you book</li>
          </ul>
        </aside>
        <div className="auth-card panel">{children}</div>
      </div>
    </main>
  )
}
