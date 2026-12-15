// Address and city search with suggestions while typing. Results come from Photon
// (OpenStreetMap data) through the OnCall server, limited to Lebanon.
// onPick receives a place: { lat, lng, zoom, label, address, ... } with real coordinates.
import { useEffect, useId, useRef, useState } from 'react'
import { MapPin, Loader2, X } from 'lucide-react'
import { searchPlaces } from '../../api/location.api.js'
import { insideServiceArea } from './mapSetup.js'
import { site } from '../../config/site.js'

const MIN_CHARS = 3
const DEBOUNCE_MS = 300

export default function PlaceSearch({
  label,
  placeholder = 'City, area or street',
  defaultValue = '',
  onPick,
  onTextChange,
  autoFocus = false,
  className = '',
  inputId: givenId,
  hint = null,
  children,
}) {
  const uid = useId()
  const inputId = givenId ?? `${uid}-input`
  const listId = `${uid}-list`
  const [text, setText] = useState(defaultValue)
  const [open, setOpen] = useState(false)
  const [suggestions, setSuggestions] = useState([])
  const [searched, setSearched] = useState(null) // the text the current suggestions belong to
  const [active, setActive] = useState(-1)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const wrapRef = useRef(null)
  const requestRef = useRef(0)

  useEffect(() => setText(defaultValue), [defaultValue])

  // Ask for suggestions a moment after typing stops. Only the newest answer is shown.
  useEffect(() => {
    if (!open) return undefined
    const query = text.trim()
    const requestId = ++requestRef.current
    if (query.length < MIN_CHARS) {
      setSuggestions([])
      setSearched(null)
      setBusy(false)
      return undefined
    }
    const controller = new AbortController()
    setBusy(true)
    const timer = setTimeout(async () => {
      try {
        const result = await searchPlaces(query, controller.signal)
        if (requestId !== requestRef.current) return
        setSuggestions(result.places ?? [])
        setSearched(query)
        setActive(-1)
        setError(null)
      } catch (err) {
        if (err.name === 'AbortError' || requestId !== requestRef.current) return
        setSuggestions([])
        setSearched(null)
        setError(`${err.message} You can still use your current location.`)
      } finally {
        if (requestId === requestRef.current) setBusy(false)
      }
    }, DEBOUNCE_MS)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [text, open])

  // Close the list on a click elsewhere
  useEffect(() => {
    if (!open) return undefined
    const onDown = (event) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  function pick(place) {
    const point = { lat: Number(place.lat), lng: Number(place.lng) }
    requestRef.current++ // any answer still on its way is now out of date
    setText(place.label)
    setOpen(false)
    setSuggestions([])
    setBusy(false)
    if (!insideServiceArea(point)) {
      setError(`This place is outside ${site.serviceArea.name}. OnCall currently serves ${site.serviceArea.name} only.`)
      return
    }
    setError(null)
    onPick?.({ ...place, ...point })
  }

  function onKeyDown(event) {
    if (event.key === 'Escape') {
      setOpen(false)
      return
    }
    if (!open || suggestions.length === 0) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive((index) => (index + 1) % suggestions.length)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((index) => (index <= 0 ? suggestions.length - 1 : index - 1))
    } else if (event.key === 'Enter' && active >= 0) {
      event.preventDefault()
      pick(suggestions[active])
    }
  }

  const query = text.trim()
  const listOpen = open && suggestions.length > 0
  const noMatch = open && !busy && !error && searched === query && query.length >= MIN_CHARS && suggestions.length === 0

  return (
    <div className={`place-search ${className}`} ref={wrapRef}>
      {label && <label className="field-label" htmlFor={inputId}>{label}</label>}
      <div className="input-shell">
        <MapPin size={20} aria-hidden="true" className="input-shell-icon" />
        <input
          id={inputId}
          type="text"
          value={text}
          onChange={(event) => {
            setText(event.target.value)
            setOpen(true)
            setError(null)
            onTextChange?.(event.target.value)
          }}
          onFocus={() => text.trim().length >= MIN_CHARS && setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          autoComplete="off"
          autoFocus={autoFocus}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={listOpen}
          aria-controls={listId}
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          aria-busy={busy}
        />
        {busy && <Loader2 size={18} className="spin input-shell-busy" aria-label="Searching places" />}
        {!busy && text && (
          <button
            type="button"
            className="icon-button input-clear"
            onClick={() => {
              setText('')
              setSuggestions([])
              setError(null)
              onTextChange?.('')
              document.getElementById(inputId)?.focus()
            }}
            aria-label="Clear the place"
          >
            <X size={16} />
          </button>
        )}
        {children}
      </div>

      {listOpen && (
        <div className="suggest-panel">
          <ul id={listId} role="listbox" aria-label="Matching places">
            {suggestions.map((place, index) => (
              <li
                key={place.id ?? `${place.lat}:${place.lng}:${index}`}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === active}
                className={index === active ? 'is-active' : ''}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => pick(place)}
                onMouseEnter={() => setActive(index)}
              >
                <MapPin size={16} aria-hidden="true" />
                <span>
                  <strong>{place.primary ?? place.label}</strong>
                  {place.secondary && <span className="muted">{place.secondary}</span>}
                </span>
              </li>
            ))}
          </ul>
          <p className="suggest-attribution">
            Search by Photon, ©{' '}
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors
          </p>
        </div>
      )}

      {open && !busy && query.length > 0 && query.length < MIN_CHARS && (
        <p className="field-hint">Type at least {MIN_CHARS} letters to see suggestions.</p>
      )}
      {noMatch && (
        <p className="field-hint" role="status">No place in {site.serviceArea.name} matches “{query}”. Check the spelling or try a nearby town.</p>
      )}
      {error && <p className="field-error" role="alert">{error}</p>}
      {hint && !error && !noMatch && <p className="field-hint">{hint}</p>}
    </div>
  )
}
