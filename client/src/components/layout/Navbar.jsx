// Compact top bar. Logged in: logo, the links for the person's role and the account menu
// (one menu button on phones). Messages shows how many are unread.
// Not logged in: logo with Log in / Sign up only.
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { Menu, X, LogOut, FileText, MapPin, ChevronDown, LifeBuoy, Store, Briefcase } from 'lucide-react'
import Logo from '../ui/Logo.jsx'
import Avatar from '../ui/Avatar.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import { useRealtime } from '../../context/RealtimeContext.jsx'

function mainLinks(user) {
  const home = { to: '/', label: 'Home', end: true }
  if (user.role === 'provider') {
    return [home, { to: '/provider/requests', label: 'Requests' }, { to: '/messages', label: 'Messages', unread: true }, { to: '/provider/business', label: 'My business' }]
  }
  if (user.role === 'admin') {
    return [home, { to: '/services', label: 'Explore services' }, { to: '/admin', label: 'Admin' }]
  }
  return [home, { to: '/services', label: 'Explore services' }, { to: '/messages', label: 'Messages', unread: true }, { to: '/for-professionals', label: 'Become a provider' }]
}

// Where a logged-in person can go from their account
function accountLinks(user) {
  const links = {
    customer: [
      { to: '/requests', label: 'My requests', icon: FileText },
      { to: '/addresses', label: 'Saved addresses', icon: MapPin },
    ],
    provider: [
      { to: '/provider/business', label: 'My business', icon: Store },
      { to: '/provider/service-area', label: 'My service area', icon: MapPin },
      { to: '/for-professionals', label: 'Professional guide', icon: Briefcase },
    ],
  }[user.role] ?? []
  return [...links, { to: '/help', label: 'Help', icon: LifeBuoy }]
}

// Desktop: the person's name opens a small menu, so the bar stays short
function AccountMenu({ user, onLogout }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const location = useLocation()

  useEffect(() => setOpen(false), [location.pathname])
  useEffect(() => {
    if (!open) return undefined
    const onDown = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false)
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="account-menu" ref={ref}>
      <button type="button" className="account-button" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((o) => !o)}>
        <Avatar name={user.fullName} id={user.id} size="sm" />
        <span>Account</span>
        <ChevronDown size={16} aria-hidden="true" className="account-chevron" />
      </button>
      {open && (
        <div className="account-dropdown">
          <p className="account-dropdown-head">
            <strong>{user.fullName}</strong>
            <span className="muted">{user.email}</span>
          </p>
          <ul>
            {accountLinks(user).map(({ to, label, icon: Icon }) => (
              <li key={to + label}>
                <Link to={to}><Icon size={18} aria-hidden="true" /> {label}</Link>
              </li>
            ))}
            <li>
              <button type="button" onClick={onLogout}><LogOut size={18} aria-hidden="true" /> Log out</button>
            </li>
          </ul>
        </div>
      )}
    </div>
  )
}

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const { user, logout } = useAuth()
  const { unread } = useRealtime()
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => setOpen(false), [location.pathname, location.search])

  async function handleLogout() {
    await logout()
    navigate('/login')
  }

  // On the login and sign-up pages, keep "where they were heading" when switching between the two
  const next = new URLSearchParams(location.search).get('next')
  const carryNext = next ? `?next=${encodeURIComponent(next)}` : ''

  return (
    <header className={`navbar ${open ? 'is-open' : ''}`}>
      <div className="container navbar-inner">
        <Logo />

        {/* Not logged in: only the way in, since every other page needs an account */}
        {!user && (
          <div className="navbar-guest">
            {location.pathname !== '/login' && <Link to={`/login${carryNext}`} className="button button-secondary button-small">Log in</Link>}
            {location.pathname !== '/signup' && <Link to={`/signup${carryNext}`} className="button button-primary button-small">Sign up</Link>}
          </div>
        )}

        {user && (
          <>
            <button type="button" className="navbar-toggle" aria-expanded={open} aria-controls="main-nav" onClick={() => setOpen((o) => !o)}>
              {open ? <X size={24} aria-hidden="true" /> : <Menu size={24} aria-hidden="true" />}
              <span className="visually-hidden">{open ? 'Close menu' : 'Open menu'}</span>
            </button>

            <nav id="main-nav" className="navbar-nav" aria-label="Main">
              <ul className="navbar-links">
                {mainLinks(user).map((l) => (
                  <li key={l.label}>
                    <NavLink to={l.to} end={l.end} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                      {l.label}
                      {l.unread && unread > 0 && (
                        <span className="badge-count nav-badge">{unread > 99 ? '99+' : unread}<span className="visually-hidden"> unread</span></span>
                      )}
                    </NavLink>
                  </li>
                ))}
              </ul>

              <div className="navbar-account">
                <AccountMenu user={user} onLogout={handleLogout} />
                {/* In the phone menu the account links are listed directly, no second menu to open */}
                <div className="navbar-account-list">
                  <p className="navbar-account-name">
                    <Avatar name={user.fullName} id={user.id} size="sm" />
                    <span>{user.fullName}</span>
                  </p>
                  {accountLinks(user).map(({ to, label, icon: Icon }) => (
                    <NavLink key={to + label} to={to} className="nav-link">
                      <Icon size={20} aria-hidden="true" /> {label}
                    </NavLink>
                  ))}
                  <button type="button" className="nav-link nav-link-button" onClick={handleLogout}>
                    <LogOut size={20} aria-hidden="true" /> Log out
                  </button>
                </div>
              </div>
            </nav>
          </>
        )}
      </div>
    </header>
  )
}
