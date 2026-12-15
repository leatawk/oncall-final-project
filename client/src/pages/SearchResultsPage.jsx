import { useEffect, useState } from 'react'
import { Link, useLocation as useRouterLocation, useSearchParams } from 'react-router-dom'
import { List, Map as MapIcon, MapPin, LocateFixed, SearchX, Send, Loader2, Navigation, Wallet, Star, CalendarDays, Users, Search, SlidersHorizontal } from 'lucide-react'
import ServiceSearchBar from '../components/search/ServiceSearchBar.jsx'
import FilterPill, { OptionList } from '../components/search/FilterPill.jsx'
import ProviderCard from '../components/providers/ProviderCard.jsx'
import ProvidersMap from '../components/map/ProvidersMap.jsx'
import EmptyState from '../components/ui/EmptyState.jsx'
import ErrorMessage from '../components/ui/ErrorMessage.jsx'
import { SkeletonCards } from '../components/ui/Loading.jsx'
import { useApi } from '../hooks/useApi.js'
import { useCatalogue } from '../hooks/useCatalogue.js'
import { useGeolocation } from '../hooks/useGeolocation.js'
import { useSearchLocation } from '../context/LocationContext.jsx'
import { searchProviders } from '../api/providers.api.js'
import { insideServiceArea } from '../components/map/mapSetup.js'
import { formatDate } from '../utils/format.js'

function beirutDate(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 86400000)
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Beirut' }).format(d) // YYYY-MM-DD
}

function PricePanel({ params, set, close }) {
  const [price, setPrice] = useState(params.get('maxPrice') ?? '')
  const [quotes, setQuotes] = useState(params.get('includeQuote') !== 'false')
  return (
    <form
      className="pill-form"
      onSubmit={(e) => {
        e.preventDefault()
        set({ maxPrice: price || null, includeQuote: quotes ? null : 'false' })
        close()
      }}
    >
      <label className="field">
        <span className="field-label">Maximum price (USD)</span>
        <input type="number" min="0" step="1" inputMode="numeric" placeholder="No limit" value={price} onChange={(e) => setPrice(e.target.value)} autoFocus />
      </label>
      <label className="checkbox">
        <input type="checkbox" checked={quotes} onChange={(e) => setQuotes(e.target.checked)} />
        Include professionals who send a quotation
      </label>
      <button type="submit" className="button button-primary button-block">Apply</button>
    </form>
  )
}

export default function SearchResultsPage() {
  const [params, setParams] = useSearchParams()
  const routerLocation = useRouterLocation()
  const { categories, subcategories } = useCatalogue()
  const { location: savedLocation, setLocation } = useSearchLocation()
  const { locate, locating, error: gpsError } = useGeolocation()
  // Phones show a one-line summary of the search; tapping it opens the full search bar.
  const [editing, setEditing] = useState(false)
  useEffect(() => setEditing(false), [routerLocation.search])

  // The URL is the source of truth, so results can be shared and bookmarked.
  const lat = params.get('lat')
  const lng = params.get('lng')
  const point = lat && lng ? { lat: Number(lat), lng: Number(lng) } : null
  const label = params.get('label') ?? (point ? 'Selected location' : null)

  // If the visitor already chose a location elsewhere, use it.
  useEffect(() => {
    if (!point && savedLocation) {
      const next = new URLSearchParams(params)
      next.set('lat', savedLocation.lat.toFixed(7))
      next.set('lng', savedLocation.lng.toFixed(7))
      if (savedLocation.label) next.set('label', savedLocation.label)
      setParams(next, { replace: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // A location that arrives in the link (shared or bookmarked results) becomes the current search location
  useEffect(() => {
    if (point && (!savedLocation || Math.abs(savedLocation.lat - point.lat) > 1e-6 || Math.abs(savedLocation.lng - point.lng) > 1e-6)) {
      setLocation({ lat: point.lat, lng: point.lng, label, source: 'search' })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lat, lng])

  const view = params.get('view') === 'map' ? 'map' : 'list'
  const page = Number(params.get('page') ?? 1)
  const radius = Number(params.get('radius') ?? 10)
  const query = {
    service: params.get('service'),
    category: params.get('category'),
    q: params.get('q'),
    lat: point?.lat,
    lng: point?.lng,
    radius,
    maxPrice: params.get('maxPrice'),
    includeQuote: params.get('includeQuote'),
    minRating: params.get('minRating'),
    availableOn: params.get('availableOn'),
    providerType: params.get('providerType'),
    sort: params.get('sort') ?? (point ? 'distance' : 'rating'),
    page,
  }
  const key = JSON.stringify(query)
  const { data, error, loading, reload } = useApi((signal) => searchProviders(query, signal), [key])

  function set(changes, { scrollTop = false } = {}) {
    const next = new URLSearchParams(params)
    Object.entries(changes).forEach(([k, v]) => (v === null || v === undefined || v === '' ? next.delete(k) : next.set(k, v)))
    if (!('page' in changes)) next.delete('page')
    setParams(next)
    // A new page of results starts at the top, not where the "Next" button was
    if (scrollTop) window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const [gpsNote, setGpsNote] = useState(null)
  async function useGps() {
    setGpsNote(null)
    try {
      const pos = await locate()
      if (!insideServiceArea(pos)) {
        setGpsNote('Your current position seems to be outside Lebanon. Type your area in the "Where?" box instead.')
        return
      }
      setLocation({ lat: pos.lat, lng: pos.lng, label: 'Current location', source: 'gps' })
      set({ lat: pos.lat.toFixed(7), lng: pos.lng.toFixed(7), label: 'Current location' })
    } catch {
      /* message shown from gpsError */
    }
  }

  const today = beirutDate(0)
  const tomorrow = beirutDate(1)
  const categoryName = categories?.find((c) => c.slug === query.category)?.name
  const serviceName = data?.service?.name ?? subcategories.find((s) => s.slug === query.service)?.name
  const what = serviceName ?? categoryName ?? (query.q ? `"${query.q}"` : 'all services')
  const total = data?.total ?? 0
  const pages = Math.max(1, Math.ceil(total / 20))
  const returnTo = encodeURIComponent(routerLocation.pathname + routerLocation.search)

  const availabilityText = !query.availableOn
    ? null
    : query.availableOn === today
      ? 'Available today'
      : query.availableOn === tomorrow
        ? 'Available tomorrow'
        : `Available ${formatDate(`${query.availableOn}T12:00:00`, { day: 'numeric', month: 'short' })}`
  const filtersActive = ['maxPrice', 'minRating', 'availableOn', 'providerType', 'includeQuote'].some((k) => params.get(k))
  const clearFilters = () => set({ maxPrice: null, includeQuote: null, minRating: null, availableOn: null, providerType: null })
  const keep = { view: params.get('view'), radius: params.get('radius') }
  const searchText = serviceName ?? (categoryName ? `All ${categoryName}` : query.q ?? '')

  function openEditor() {
    setEditing(true)
    requestAnimationFrame(() => document.querySelector('.search-top-full input')?.focus())
  }

  return (
    <main className="page page-search">
      <div className={`search-top ${editing ? 'is-editing' : ''}`}>
        <div className="container">
          <button type="button" className="search-summary" onClick={openEditor} aria-label={`Change search: ${what}, ${point ? label : 'anywhere in Lebanon'}`}>
            <Search size={18} aria-hidden="true" />
            <span className="search-summary-text">
              <strong>{serviceName ?? categoryName ?? (query.q || 'All services')}</strong>
              <span className="muted">{point ? label : 'Anywhere in Lebanon'}</span>
            </span>
            <span className="search-summary-edit">Change</span>
          </button>
          <div className="search-top-full">
            <ServiceSearchBar key={query.service ?? query.category ?? query.q ?? 'any'} variant="inline" initialText={searchText} keep={keep} />
            {editing && (
              <button type="button" className="link-button search-top-cancel" onClick={() => setEditing(false)}>
                Cancel
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="container results-column">
        <div className="results-head">
          <div>
            <h1 className="results-title">
              {loading ? 'Searching…' : `${total} professional${total === 1 ? '' : 's'}`}
              <span className="results-what"> for {what}</span>
            </h1>
            <p className="muted">{point ? `Serving ${label}, within ${radius} km in a straight line` : 'Anywhere in Lebanon'}</p>
          </div>
          <div className="results-controls">
            <label className="sort-select">
              <span className="visually-hidden">Sort by</span>
              <select value={query.sort} onChange={(e) => set({ sort: e.target.value })}>
                {point && <option value="distance">Nearest first</option>}
                <option value="rating">Highest rated</option>
                <option value="price">Lowest price</option>
              </select>
            </label>

            <div className="segmented segmented-icons" role="group" aria-label="View">
              <button type="button" className={`segment ${view === 'list' ? 'is-active' : ''}`} onClick={() => set({ view: null, page })} aria-pressed={view === 'list'}>
                <List size={16} aria-hidden="true" /> List
              </button>
              <button type="button" className={`segment ${view === 'map' ? 'is-active' : ''}`} onClick={() => set({ view: 'map', page })} aria-pressed={view === 'map'}>
                <MapIcon size={16} aria-hidden="true" /> Map
              </button>
            </div>
          </div>
        </div>

        {!point && (
          <div className="notice notice-location">
            <MapPin size={20} aria-hidden="true" />
            <p>
              <strong>Where should the professional come?</strong>
              <span>Add your area to see who serves it and how far away they are.</span>
            </p>
            <div className="notice-buttons">
              <button type="button" className="button button-primary button-small" onClick={useGps} disabled={locating}>
                {locating ? <Loader2 size={16} className="spin" aria-hidden="true" /> : <LocateFixed size={16} aria-hidden="true" />} Use my location
              </button>
              <Link to={`/location?return=${returnTo}`} className="button button-secondary button-small">
                <MapPin size={16} aria-hidden="true" /> Choose a place
              </Link>
            </div>
            {(gpsError || gpsNote) && <p className="field-error notice-error">{gpsNote ?? gpsError}</p>}
          </div>
        )}

        <div className="pill-row" role="toolbar" aria-label="Filters">
          <span className="pill-row-label"><SlidersHorizontal size={16} aria-hidden="true" /> Filters</span>
          {point && (
            <FilterPill label="Distance" value={`Within ${radius} km`} icon={Navigation} active={radius !== 10}>
              {(close) => <OptionList options={[5, 10, 25, 50].map((r) => [r, `Within ${r} km`])} value={radius} onPick={(r) => set({ radius: r === 10 ? null : r })} close={close} />}
            </FilterPill>
          )}

          <FilterPill label="Price" value={query.maxPrice ? `Up to $${query.maxPrice}` : 'Price'} icon={Wallet} active={Boolean(query.maxPrice || query.includeQuote)}>
            {(close) => <PricePanel params={params} set={set} close={close} />}
          </FilterPill>

          <FilterPill label="Rating" value={query.minRating ? `${query.minRating}+ stars` : 'Rating'} icon={Star} active={Boolean(query.minRating)}>
            {(close) => <OptionList options={[[null, 'Any rating'], ['4', '4.0 and above'], ['4.5', '4.5 and above']]} value={query.minRating} onPick={(v) => set({ minRating: v })} close={close} />}
          </FilterPill>

          <FilterPill label="Availability" value={availabilityText ?? 'Any day'} icon={CalendarDays} active={Boolean(query.availableOn)}>
            {(close) => (
              <>
                <OptionList options={[[null, 'Any day'], [today, 'Today'], [tomorrow, 'Tomorrow']]} value={query.availableOn} onPick={(v) => set({ availableOn: v })} close={close} />
                <label className="field pill-date">
                  <span className="field-label">Or pick a date</span>
                  <input type="date" min={today} value={query.availableOn ?? ''} onChange={(e) => { set({ availableOn: e.target.value || null }); close() }} />
                </label>
              </>
            )}
          </FilterPill>

          <FilterPill label="Provider type" value={query.providerType === 'business' ? 'Businesses' : query.providerType === 'individual' ? 'Individuals' : 'Anyone'} icon={Users} active={Boolean(query.providerType)}>
            {(close) => <OptionList options={[[null, 'Anyone'], ['individual', 'Individuals'], ['business', 'Businesses']]} value={query.providerType} onPick={(v) => set({ providerType: v })} close={close} />}
          </FilterPill>

          {filtersActive && (
            <button type="button" className="link-button" onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </div>

        {query.service && point && total > 1 && (
          <div className="notice notice-action">
            <Send size={18} aria-hidden="true" />
            <p>Not sure who to choose? Send one request and let several professionals quote.</p>
            <Link to={`/request/new?service=${query.service}`} className="button button-secondary button-small">
              Request quotations
            </Link>
          </div>
        )}

        <div aria-live="polite" aria-busy={loading}>
          <ErrorMessage error={error} onRetry={reload} />
          {loading && <SkeletonCards count={3} />}

          {!loading && data && total === 0 && (
            <EmptyState
              icon={SearchX}
              title="No professional matches yet"
              action={
                filtersActive ? (
                  <button type="button" className="button button-secondary" onClick={clearFilters}>
                    Clear filters
                  </button>
                ) : point && radius < 50 ? (
                  <button type="button" className="button button-secondary" onClick={() => set({ radius: 50 })}>
                    Search within 50 km
                  </button>
                ) : null
              }
            >
              {point ? 'Try a larger distance, fewer filters, or a nearby town.' : 'Try another service or fewer filters.'}
            </EmptyState>
          )}

          {!loading && data && total > 0 && view === 'map' && (
            <ProvidersMap center={point} label={label} radiusM={point ? radius * 1000 : null} />
          )}

          {!loading && data && total > 0 && (
            <div className="provider-list">
              {data.providers.map((p) => (
                <ProviderCard key={p.id} provider={p} serviceSlug={query.service} />
              ))}
            </div>
          )}
        </div>

        {pages > 1 && (
          <nav className="pagination" aria-label="Result pages">
            <button type="button" className="button button-secondary button-small" disabled={page <= 1} onClick={() => set({ page: page - 1 }, { scrollTop: true })}>
              Previous
            </button>
            <span className="muted">Page {page} of {pages}</span>
            <button type="button" className="button button-secondary button-small" disabled={page >= pages} onClick={() => set({ page: page + 1 }, { scrollTop: true })}>
              Next
            </button>
          </nav>
        )}
      </div>
    </main>
  )
}
