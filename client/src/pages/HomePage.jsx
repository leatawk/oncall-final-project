// Home: the search (service + city) with the map of the chosen place, then categories,
// popular services, highly rated services and popular businesses. Everything comes from
// the database: categories, review averages and businesses are never made up here.
import { Link } from 'react-router-dom'
import { ChevronRight, X, Clock3, ShieldCheck, CircleAlert, BadgeCheck, MessageCircle, Star, Briefcase } from 'lucide-react'
import Stars from '../components/ui/Stars.jsx'
import BusinessLogo from '../components/ui/BusinessLogo.jsx'
import SampleBadge from '../components/ui/SampleBadge.jsx'
import { fetchFeatured } from '../api/providers.api.js'
import { useAuth } from '../context/AuthContext.jsx'
import { fetchMyBusiness } from '../api/business.api.js'
import ServiceSearchBar, { buildSearchUrl } from '../components/search/ServiceSearchBar.jsx'
import MapPreview from '../components/map/MapPreview.jsx'
import CategoryIcon from '../components/ui/CategoryIcon.jsx'
import { useApi } from '../hooks/useApi.js'
import { useCatalogue } from '../hooks/useCatalogue.js'
import { useSearchLocation } from '../context/LocationContext.jsx'
import { fetchPopular, fetchTopRated } from '../api/catalogue.api.js'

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
            {s.providerCount > 0 && <span className="popular-card-meta">{s.providerCount} professionals</span>}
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


function Categories() {
  const { categories } = useCatalogue()
  if (!categories?.length) return <ul className="category-grid" aria-busy="true">{Array.from({ length: 7 }, (_, i) => <li key={i} className="popular-skeleton" />)}</ul>
  return (
    <ul className="category-grid">
      {categories.map((c) => (
        <li key={c.slug}>
          <Link to={`/services/${c.slug}`} className="category-card">
            <CategoryIcon slug={c.slug} size={28} />
            <span className="category-card-name">{c.name}</span>
            <span className="category-card-meta">{c.subcategories.length} services</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

// Services whose reviews average highest (only services with at least 3 reviews)
function TopRatedServices() {
  const { data, error } = useApi((signal) => fetchTopRated(signal), [])
  const { location } = useSearchLocation()
  if (error || (data && !data.services.length)) return <p className="muted">Ratings appear here once customers review the services they used.</p>
  if (!data) return <ul className="rated-grid" aria-busy="true">{Array.from({ length: 6 }, (_, i) => <li key={i} className="popular-skeleton" />)}</ul>
  return (
    <ol className="rated-grid">
      {data.services.map((s) => (
        <li key={s.slug}>
          <Link to={buildSearchUrl({ service: s.slug, location })} className="rated-card">
            <CategoryIcon slug={s.categorySlug} size={22} />
            <span className="rated-card-text">
              <strong>{s.name}</strong>
              <span className="muted">{s.categoryName}</span>
            </span>
            <span className="rated-card-score" aria-label={`Rated ${s.rating.average.toFixed(1)} out of 5 from ${s.rating.count} reviews`}>
              <strong>{s.rating.average.toFixed(1)}</strong>
              <Stars value={s.rating.average} size={15} />
              <span className="muted">{s.rating.count} reviews</span>
            </span>
          </Link>
        </li>
      ))}
    </ol>
  )
}

// The most reviewed businesses, the best of each category first
function PopularBusinesses() {
  const { data, error } = useApi((signal) => fetchFeatured('popular', signal), [])
  if (error || (data && !data.providers.length)) return <p className="muted">Approved businesses appear here as customers review them.</p>
  if (!data) return <ul className="biz-grid" aria-busy="true">{Array.from({ length: 6 }, (_, i) => <li key={i} className="popular-skeleton biz-skeleton" />)}</ul>
  return (
    <ul className="biz-grid">
      {data.providers.map((p) => (
        <li key={p.id}>
          <Link to={`/providers/${p.id}`} className="biz-card">
            <span className="biz-card-top">
              <BusinessLogo name={p.displayName} url={p.logoUrl} size="lg" />
              <span className="biz-card-title">
                <strong>{p.displayName}</strong>
                <span className="muted">{p.category?.name ?? p.service?.name}</span>
              </span>
            </span>
            {p.summary && <span className="biz-card-summary">{p.summary}</span>}
            <span className="biz-card-foot">
              {p.rating.count > 0 ? (
                <span className="biz-card-rating" aria-label={`Rated ${p.rating.average.toFixed(1)} out of 5 from ${p.rating.count} reviews`}>
                  <Stars value={p.rating.average} size={15} /> <strong>{p.rating.average.toFixed(1)}</strong> <span className="muted">({p.rating.count})</span>
                </span>
              ) : <span className="rating rating-new">New on OnCall</span>}
              <span className="muted">{p.city ?? 'Lebanon'}</span>
              {p.isSample ? <SampleBadge /> : <span className="badge badge-verified"><BadgeCheck size={13} aria-hidden="true" /> Verified</span>}
            </span>
          </Link>
        </li>
      ))}
    </ul>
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
        <span className="hero-shape hero-shape-a" aria-hidden="true" />
        <span className="hero-shape hero-shape-b" aria-hidden="true" />
        <span className="hero-shape hero-shape-c" aria-hidden="true" />
        <div className="container home-hero-grid">
          <div className="home-search">
            <h1 id="home-title" className="home-title">Find the help you need, near you.</h1>
            <p className="home-subtitle">Discover trusted professionals in your area.</p>
            <div className="home-search-card">
              <ServiceSearchBar variant="hero" placeInputId={PLACE_INPUT_ID} />
            </div>
            <ul className="home-promises">
              <li><ShieldCheck size={18} aria-hidden="true" /> Every business is approved first</li>
              <li><Star size={18} aria-hidden="true" /> Ratings from real customers</li>
              <li><MessageCircle size={18} aria-hidden="true" /> Chat before you book</li>
            </ul>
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

      <section className="home-section home-categories" aria-labelledby="categories-title">
        <div className="container">
          <div className="section-head">
            <h2 id="categories-title" className="section-title">Browse by category</h2>
            <Link to="/services" className="text-link">All services <ChevronRight size={18} aria-hidden="true" /></Link>
          </div>
          <Categories />
        </div>
      </section>

      <section className="home-section home-popular" aria-labelledby="popular-title">
        <div className="container">
          <div className="section-head">
            <h2 id="popular-title" className="section-title">Popular services</h2>
            <Link to="/services" className="text-link">View all services <ChevronRight size={18} aria-hidden="true" /></Link>
          </div>
          <PopularServices />
        </div>
      </section>

      <section className="home-section home-rated" aria-labelledby="rated-title">
        <div className="container">
          <div className="section-head">
            <h2 id="rated-title" className="section-title">Highly rated services</h2>
            <p className="muted">Average of customer reviews</p>
          </div>
          <TopRatedServices />
        </div>
      </section>

      <section className="home-section home-businesses" aria-labelledby="businesses-title">
        <div className="container">
          <div className="section-head">
            <h2 id="businesses-title" className="section-title">Popular businesses</h2>
            <p className="muted">The most reviewed on OnCall</p>
          </div>
          <PopularBusinesses />
        </div>
      </section>

      {user?.role === 'customer' && (
        <section className="home-section home-pro-band" aria-labelledby="pro-band-title">
          <div className="container pro-band">
            <Briefcase size={32} aria-hidden="true" />
            <div>
              <h2 id="pro-band-title">Do you offer a service?</h2>
              <p>List your business on OnCall, get requests from customers near you and chat with them.</p>
            </div>
            <Link to="/for-professionals" className="button button-accent">Become a provider</Link>
          </div>
        </section>
      )}
    </main>
  )
}
