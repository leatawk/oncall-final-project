// Navy band at the end of every page: help and legal links, and who provides the maps and address data.
import { Link } from 'react-router-dom'
import { site } from '../../config/site.js'
import { useAuth } from '../../context/AuthContext.jsx'
import Logo from '../ui/Logo.jsx'

const SOCIAL_LABELS = { instagram: 'Instagram', facebook: 'Facebook', linkedin: 'LinkedIn' }

export default function Footer() {
  const { user } = useAuth()
  const social = Object.entries(site.social).filter(([, url]) => url)
  return (
    <footer className="footer">
      <div className="container footer-inner">
        <Logo inverse />
        <nav aria-label="Help and legal">
          <ul className="footer-links">
            {/* Before logging in, only the two legal pages are open */}
            {user && <li><Link to="/about">About</Link></li>}
            {user && <li><Link to="/help">Help</Link></li>}
            {user && <li><Link to="/contact">Contact</Link></li>}
            <li><Link to="/terms">Terms</Link></li>
            <li><Link to="/privacy">Privacy</Link></li>
            {user && <li><Link to="/status">System status</Link></li>}
            {social.map(([key, url]) => (
              <li key={key}><a href={url} target="_blank" rel="noreferrer">{SOCIAL_LABELS[key]}</a></li>
            ))}
          </ul>
        </nav>
        <p className="footer-credits">
          © {new Date().getFullYear()} OnCall. Map previews by Google Maps. Address search by Photon, using data ©{' '}
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>.
        </p>
      </div>
    </footer>
  )
}
