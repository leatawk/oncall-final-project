import { Suspense, useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Navbar from './Navbar.jsx'
import Footer from './Footer.jsx'
import Loading from '../ui/Loading.jsx'

// Scrolls to the top on page change, or to #section links.
function ScrollManager() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (hash) {
      const el = document.getElementById(hash.slice(1))
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' })
        return
      }
    }
    window.scrollTo(0, 0)
  }, [pathname, hash])
  return null
}

export default function Layout() {
  const { pathname } = useLocation()
  const isHome = pathname === '/'
  return (
    <>
      <a href="#main-content" className="skip-link">Skip to content</a>
      <ScrollManager />
      <Navbar />
      <div id="main-content" className={`main-content ${isHome ? 'main-content-home' : ''}`}>
        <Suspense fallback={<Loading label="Loading page" />}>
          <Outlet />
        </Suspense>
      </div>
      {/* The home page stays short: no footer there. Every other page keeps the help and legal links. */}
      {!isHome && <Footer />}
    </>
  )
}
