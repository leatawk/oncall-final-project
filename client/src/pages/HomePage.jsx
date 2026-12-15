// Home: one search (service + city), the map of the chosen place, and six popular services.
// Kept deliberately short: no footer, no long texts. Legal and help links are in the
// footer of every other page and in the account menu.
import { Link } from 'react-router-dom'
import { ChevronRight, X, Clock3, ShieldCheck, CircleAlert } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import { fetchMyBusiness } from '../api/business.api.js'
import ServiceSearchBar, { buildSearchUrl } from '../components/search/ServiceSearchBar.jsx'
import MapPreview from '../components/map/MapPreview.jsx'
import CategoryIcon from '../components/ui/CategoryIcon.jsx'
import { useApi } from '../hooks/useApi.js'
import { useCatalogue } from '../hooks/useCatalogue.js'
import { useSearchLocation } from '../context/LocationContext.jsx'
import { fetchPopular } from '../api/catalogue.api.js'

const PLACE_INPUT_ID = 'home-place'

function PopularServices() {
  const popular = useApi((signal) => fetchPopular(signal), [])
  const { subcategories } = useCatalogue()
  const { location } = useSearchLocation()
  // The six services with the most professionals; until those are known, the first six of the catalogue
  const services = (popular.data?.services?.length ? popular.data.services : subcategories).slice(0, 6)

  if (popular.loading && !subcategories.length) {
    return <ul className="popular-grid" aria-busy="true">{Array.from({ length: 6 }, (_, i) => <li key={i} className="popular-skeleton" />)}</ul>
  }
  if (!services.length) return <p className="muted">Services will appear here once the catalogue is loaded.</p>
  return (
    <ul className="popular-grid">
      {services.map((s) => (
        <li key={s.slug}>
          <Link to={buildSearchUrl({ service: s.slug, location })} className="popular-card">
            <CategoryIcon slug={s.categorySlug ?? s.category?.slug} size={24} />
            <span>{s.name}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

// Professionals: where their business stands, and the way to their requests and listing
function BusinessStrip() {
  const { data } = useApi((signal) => fetchMyBusiness(signal), [])
  const b = data?.business
  if (!b) return null
  const live = b.status === 'verified'
  const Icon = live ? ShieldCheck : b.status === 'pending' ? Clock3 : CircleAlert
  const text = live
    ? b.missing.length ? 'is live. Complete your listing to appear in more searches.' : 'is live. Customers can find you and send requests.'
    : b.status === 'pending'
      ? 'is waiting for approval. Complete your listing meanwhile.'
      : b.status === 'rejected' ? 'was not approved.' : 'is suspended.'
  return (
    <div className={`business-strip ${live ? 'is-live' : 'is-waiting'}`}>
      <div className="container business-strip-inner">
        <p><Icon size={20} aria-hidden="true" /> <span><strong>{b.displayName}</strong> {text}</span></p>
        <div className="button-row">
          <Link to="/provider/requests" className="button button-primary button-small">Requests</Link>
          <Link to="/provider/business" className="button button-secondary button-small">My business</Link>
        </div>
      </div>
    </div>
  )
}

export default function HomePage() {
  const { location, setLocation } = useSearchLocation()
  const { user } = useAuth()

  function changePlace() {
    const input = document.getElementById(PLACE_INPUT_ID)
    input?.focus()
    input?.select()
  }

  return (
    <main className="home">
      {user?.role === 'provider' && <BusinessStrip />}
      <section className="home-hero" aria-labelledby="home-title">
        <div className="container home-hero-grid">
          <div className="home-search">
            <h1 id="home-title" className="home-title">Find the help you need, near you.</h1>
            <p className="home-subtitle">Discover trusted professionals in your area.</p>
            <ServiceSearchBar variant="hero" placeInputId={PLACE_INPUT_ID} />
          </div>

          <MapPreview
            point={location ? { lat: location.lat, lng: location.lng } : null}
            zoom={location?.zoom ?? 13}
            placeName={location ? location.label : null}
            title={location ? `Map of ${location.label}` : 'Map of Lebanon'}
            className="home-map"
            action={
              location ? (
                <span className="map-preview-actions">
                  <button type="button" className="link-button" onClick={changePlace}>Change</button>
                  <button type="button" className="icon-button" onClick={() => setLocation(null)} aria-label="Clear the place and show all of Lebanon">
                    <X size={16} />
                  </button>
                </span>
              ) : (
                <button type="button" className="link-button" onClick={changePlace}>Choose your city</button>
              )
            }
            note="Preview only: choose or change the place with the city box or your current location."
          />
        </div>
      </section>

      <section className="home-popular" aria-labelledby="popular-title">
        <div className="container">
          <div className="section-head">
            <h2 id="popular-title" className="section-title">Popular services</h2>
            <Link to="/services" className="text-link">View all services <ChevronRight size={18} aria-hidden="true" /></Link>
          </div>
          <PopularServices />
        </div>
      </section>
    </main>
  )
}
