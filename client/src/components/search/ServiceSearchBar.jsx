// "What do you need?" + "Where?" + Search.
// What: suggests OnCall services as you type. Where: city/address search (Photon, OpenStreetMap
// data) or the current position (the browser asks permission first). The chosen place is
// shared through LocationContext, so the home page map, the results and the request form
// all use the same place. On the results page a new place applies straight away.
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, LocateFixed, Loader2, X } from 'lucide-react'
import { useCatalogue, matchService, matchCategory, suggestServices } from '../../hooks/useCatalogue.js'
import { useGeolocation } from '../../hooks/useGeolocation.js'
import { useSearchLocation } from '../../context/LocationContext.jsx'
import { searchPlaces, reverseGeocode } from '../../api/location.api.js'
import PlaceSearch from '../map/PlaceSearch.jsx'
import { insideServiceArea } from '../map/mapSetup.js'
import CategoryIcon from '../ui/CategoryIcon.jsx'

export function buildSearchUrl({ service, category, q, location, extra = {} }) {
  const qs = new URLSearchParams()
  if (service) qs.set('service', service)
  else if (category) qs.set('category', category)
  if (q) qs.set('q', q) // with a service: the typed words, so a business with exactly that name comes first
  if (location) {
    qs.set('lat', location.lat.toFixed(7))
    qs.set('lng', location.lng.toFixed(7))
    if (location.label) qs.set('label', location.label)
  }
  Object.entries(extra).forEach(([k, v]) => v !== undefined && v !== null && v !== '' && qs.set(k, v))
  return `/search?${qs}`
}

// A place from the address search -> what LocationContext keeps
const fromPlace = (place) => ({ lat: place.lat, lng: place.lng, zoom: place.zoom, label: place.label, source: 'search', address: place.address ?? null })

/**
 * variant "hero": home page (fields stacked, large). variant "inline": results page
 * (a new place searches at once; `keep` holds settings carried over, such as view and distance).
 */
export default function ServiceSearchBar({ variant = 'hero', initialText = '', keep = {}, placeInputId }) {
  const navigate = useNavigate()
  const uid = useId()
  const formRef = useRef(null)
  const choiceRef = useRef(0) // bumps on every new place choice; older async answers are ignored
  const { categories, subcategories } = useCatalogue()
  const { location, setLocation } = useSearchLocation()
  const { locate, locating } = useGeolocation()

  const [serviceText, setServiceText] = useState(initialText)
  const [picked, setPicked] = useState(null)
  const [suggestOpen, setSuggestOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [placeText, setPlaceText] = useState(location?.label ?? '')
  const [message, setMessage] = useState(null)
  const [resolving, setResolving] = useState(false)

  useEffect(() => setServiceText(initialText), [initialText])
  useEffect(() => setPlaceText(location?.label ?? ''), [location])

  const suggestions = useMemo(
    () => (suggestOpen ? suggestServices(serviceText, categories ?? [], subcategories) : []),
    [suggestOpen, serviceText, categories, subcategories],
  )
  const listOpen = suggestions.length > 0

  useEffect(() => {
    if (!listOpen) return undefined
    const onDown = (e) => formRef.current && !formRef.current.contains(e.target) && setSuggestOpen(false)
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [listOpen])

  function resolveService(text = serviceText, choice = picked) {
    if (choice && choice.name === text) return choice
    const s = matchService(text, subcategories)
    if (s) return { type: 'service', slug: s.slug, name: s.name }
    const c = matchCategory(text, categories ?? [])
    if (c) return { type: 'category', slug: c.slug, name: c.name }
    return null
  }

  function go(loc, choice = picked, text = serviceText) {
    const s = resolveService(text, choice)
    navigate(
      buildSearchUrl({
        service: s?.type === 'service' ? s.slug : undefined,
        category: s?.type === 'category' ? s.slug : undefined,
        // Typed text that is exactly a service name may also be a business name ("Makeup Artist"): send both
        q: !s ? text.trim() : s.type === 'service' && text.trim().toLowerCase() === s.name.toLowerCase() ? text.trim() : undefined,
        location: loc,
        extra: keep,
      }),
    )
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setMessage(null)
    setSuggestOpen(false)
    const typed = placeText.trim()
    if (!typed) {
      if (location) setLocation(null)
      return go(null)
    }
    if (location && typed === location.label) return go(location)

    // Typed a place without picking a suggestion: look it up, and use the best match in Lebanon
    if (typed.length < 3) return setMessage('Type at least 3 letters of your city or area, or use your current location.')
    const n = ++choiceRef.current
    setResolving(true)
    try {
      const { places } = await searchPlaces(typed)
      if (n !== choiceRef.current) return
      const best = places.find((p) => insideServiceArea(p))
      if (!best) {
        setMessage(`We could not find “${typed}” in Lebanon. Check the spelling, pick a suggestion from the list, or use your current location.`)
        return
      }
      const loc = fromPlace(best)
      setLocation(loc)
      go(loc)
    } catch (err) {
      if (n === choiceRef.current) setMessage(`${err.message} You can also use your current location.`)
    } finally {
      if (n === choiceRef.current) setResolving(false)
    }
  }

  function pickPlace(place) {
    choiceRef.current++
    setResolving(false)
    const loc = fromPlace(place)
    setLocation(loc)
    setMessage(null)
    if (variant === 'inline') go(loc)
  }

  async function useGps() {
    setMessage(null)
    const n = ++choiceRef.current
    try {
      const pos = await locate()
      if (n !== choiceRef.current) return // a place was picked meanwhile
      if (!insideServiceArea(pos)) {
        setMessage('Your current position seems to be outside Lebanon. Type your city or area instead.')
        return
      }
      const loc = { lat: pos.lat, lng: pos.lng, zoom: 16, label: 'Current location', source: 'gps' }
      setLocation(loc)
      if (variant === 'inline') go(loc)
      // Put a name on it (e.g. "Hazmieh"), without making anyone wait for it
      try {
        const { address, inServiceArea } = await reverseGeocode(pos.lat, pos.lng)
        if (n !== choiceRef.current) return
        if (inServiceArea === false) {
          setLocation(null)
          setMessage('Your current position seems to be outside Lebanon. Type your city or area instead.')
        } else if (address && variant !== 'inline') {
          setLocation({ ...loc, label: address.shortLabel, address })
        }
      } catch {
        /* the coordinates are enough; the label stays "Current location" */
      }
    } catch (err) {
      if (n === choiceRef.current) setMessage(err.message)
    }
  }

  function pickSuggestion(s) {
    const choice = { type: s.type, slug: s.slug, name: s.name }
    setServiceText(s.name)
    setPicked(choice)
    setSuggestOpen(false)
    setActive(-1)
    if (variant === 'inline') go(location, choice, s.name)
  }

  function onServiceKey(e) {
    if (e.key === 'Escape') return setSuggestOpen(false)
    if (!listOpen) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((i) => (i + 1) % suggestions.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => (i <= 0 ? suggestions.length - 1 : i - 1))
    } else if (e.key === 'Enter' && active >= 0) {
      e.preventDefault()
      pickSuggestion(suggestions[active])
    }
  }

  const listId = `${uid}-services`
  const hero = variant === 'hero'

  return (
    <form ref={formRef} className={`search-panel search-panel-${variant}`} onSubmit={handleSubmit} role="search" noValidate>
      <div className="search-panel-fields">
        <div className="service-field">
          <label className="field-label" htmlFor={`${uid}-service`}>What do you need?</label>
          <div className="input-shell">
            <Search size={20} aria-hidden="true" className="input-shell-icon" />
            <input
              id={`${uid}-service`}
              type="text"
              value={serviceText}
              onChange={(e) => {
                setServiceText(e.target.value)
                setPicked(null)
                setSuggestOpen(true)
                setActive(-1)
              }}
              onFocus={() => serviceText.trim() && !picked && setSuggestOpen(true)}
              onKeyDown={onServiceKey}
              placeholder="Cleaning, plumbing, electrical work…"
              autoComplete="off"
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={listOpen}
              aria-controls={listId}
              aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
            />
            {serviceText && (
              <button
                type="button"
                className="icon-button input-clear"
                onClick={() => {
                  setServiceText('')
                  setPicked(null)
                  document.getElementById(`${uid}-service`)?.focus()
                }}
                aria-label="Clear the service"
              >
                <X size={16} />
              </button>
            )}
          </div>
          {listOpen && (
            <div className="suggest-panel">
              <ul id={listId} role="listbox" aria-label="Matching services">
                {suggestions.map((s, i) => (
                  <li
                    key={`${s.type}-${s.slug}`}
                    id={`${listId}-${i}`}
                    role="option"
                    aria-selected={i === active}
                    className={i === active ? 'is-active' : ''}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pickSuggestion(s)}
                    onMouseEnter={() => setActive(i)}
                  >
                    <CategoryIcon slug={s.categorySlug} small />
                    <span>
                      <strong>{s.type === 'category' ? `All ${s.name}` : s.name}</strong>
                      <span className="muted">{s.type === 'category' ? 'Every service in this category' : s.categoryName}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="where-field">
          <PlaceSearch
            label={hero ? 'City or area' : 'Where?'}
            placeholder="Beirut, Jounieh, Baabda…"
            defaultValue={location?.label ?? ''}
            onPick={pickPlace}
            inputId={placeInputId}
            onTextChange={(t) => {
              setPlaceText(t)
              setMessage(null)
              if (hero && !t.trim() && location) setLocation(null)
            }}
          >
            {!hero && (
              <button type="button" className="icon-button input-gps" onClick={useGps} disabled={locating} title="Use my current location" aria-label="Use my current location">
                {locating ? <Loader2 size={18} className="spin" /> : <LocateFixed size={18} />}
              </button>
            )}
          </PlaceSearch>
          {hero && (
            <button type="button" className="link-button gps-link" onClick={useGps} disabled={locating}>
              {locating ? <Loader2 size={16} className="spin" aria-hidden="true" /> : <LocateFixed size={16} aria-hidden="true" />}
              {locating ? 'Finding your location…' : 'Use my current location'}
            </button>
          )}
        </div>

        <button type="submit" className="button button-primary search-submit" disabled={resolving}>
          {resolving ? <Loader2 size={20} className="spin" aria-hidden="true" /> : <Search size={20} aria-hidden="true" />}
          {resolving ? 'Finding the place…' : 'Search'}
        </button>
      </div>

      {message && <p className="alert alert-warning" role="alert">{message}</p>}
    </form>
  )
}
