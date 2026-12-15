// Choose a service location using free address search or browser GPS, then return to your previous page.
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Check, Home } from 'lucide-react'
import LocationPicker from '../components/map/LocationPicker.jsx'
import { fromSearchLocation, toSearchLocation, locationReady, locationProblem } from '../components/map/location.js'
import { useApi } from '../hooks/useApi.js'
import { useAuth } from '../context/AuthContext.jsx'
import { useSearchLocation } from '../context/LocationContext.jsx'
import { fetchAddresses } from '../api/location.api.js'
import { safeRedirect } from '../utils/safeRedirect.js'

function confirmLabel(path) {
  if (path === '/search') return 'Find professionals here'
  if (path === '/request/new') return 'Use this place for my request'
  return 'Use this place'
}

export default function LocationPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const returnTo = safeRedirect(params.get('return'), '/search')
  const returnPath = new URL(returnTo, window.location.origin).pathname
  const { user } = useAuth()
  const { location, setLocation } = useSearchLocation()
  const [pin, setPin] = useState(() => fromSearchLocation(location))
  const saved = useApi((signal) => (user?.role === 'customer' ? fetchAddresses(signal) : Promise.resolve({ addresses: [] })), [user?.id])
  const addresses = saved.data?.addresses ?? []

  // Hands the chosen place back to the page the visitor came from
  function choosePlace(target, label, source, addressId = null, extra = {}) {
    setLocation({ lat: target.lat, lng: target.lng, label, source, ...extra })
    const url = new URL(returnTo, window.location.origin)
    if (url.pathname === '/search') {
      url.searchParams.set('lat', target.lat.toFixed(7))
      url.searchParams.set('lng', target.lng.toFixed(7))
      url.searchParams.set('label', label)
      url.searchParams.delete('page')
    }
    if (url.pathname === '/request/new') url.searchParams.set('where', addressId ? `address:${addressId}` : 'search')
    navigate(url.pathname + url.search)
  }

  return (
    <main className="page">
      <div className="container container-mid">
        <Link to={returnTo} className="back-link"><ArrowLeft size={18} aria-hidden="true" /> Back</Link>
        <header className="page-header">
          <h1 className="page-title">Where should the professional come?</h1>
          <p className="lede">Search for an address or use your current location. Check the Google Maps preview before confirming the place.</p>
        </header>

        {addresses.length > 0 && (
          <section className="quick-addresses" aria-labelledby="quick-title">
            <h2 id="quick-title" className="field-label">Your saved addresses</h2>
            <ul>
              {addresses.map((a) => (
                <li key={a.id}>
                  <button type="button" className="quick-address" onClick={() => choosePlace(a, a.label, a.source, a.id)}>
                    <Home size={18} aria-hidden="true" />
                    <span>
                      <strong>{a.label}</strong>
                      <span className="muted">{a.formattedAddress ?? [a.area, a.city].filter(Boolean).join(', ')}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="panel">
          <LocationPicker value={pin} onChange={setPin} />
          <div className="panel-actions">
            <button type="button" className="button button-primary button-large" disabled={!locationReady(pin)} onClick={() => { const s = toSearchLocation(pin); choosePlace(pin, s.label, s.source, null, { zoom: s.zoom, address: s.address }) }}>
              <Check size={20} aria-hidden="true" /> {confirmLabel(returnPath)}
            </button>
            {user?.role === 'customer' && <Link to="/addresses" className="text-link">Manage saved addresses</Link>}
            {pin && !locationReady(pin) && <p className="field-hint" role="status">{locationProblem(pin)}</p>}
          </div>
        </div>
      </div>
    </main>
  )
}
