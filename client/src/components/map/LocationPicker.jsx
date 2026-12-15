// Choose a place: search for an address or city, or use the current position (the browser
// asks permission first). The Google Maps preview then shows exactly the chosen coordinates.
// The preview cannot be dragged or tapped to move the pin (it is an iframe), so the way to
// adjust is to search again; exact building details go in the address fields.
//
// Controlled: `value` is a location object (see location.js), `onChange` receives the next one.
// `radiusKm` (provider service areas) zooms the preview out to show roughly that distance.
import { useCallback, useEffect, useRef, useState } from 'react'
import { LocateFixed, Loader2, MapPin, AlertTriangle, ExternalLink, RotateCw } from 'lucide-react'
import PlaceSearch from './PlaceSearch.jsx'
import MapPreview from './MapPreview.jsx'
import { insideServiceArea, googleMapsLink, zoomForRadius } from './mapSetup.js'
import { newLocation, fromPlace, displayAddress, shortName } from './location.js'
import { useGeolocation } from '../../hooks/useGeolocation.js'
import { reverseGeocode } from '../../api/location.api.js'
import { site } from '../../config/site.js'

const OUTSIDE = `This place is outside ${site.serviceArea.name}. OnCall currently works in ${site.serviceArea.name} only.`

export default function LocationPicker({ value, onChange, radiusKm = null, searchLabel = 'Search for an address or area' }) {
  const { locate, locating, error: gpsError } = useGeolocation()
  const [note, setNote] = useState(null)
  const selectionRef = useRef(0) // bumps on every new choice; older async results are ignored
  const lookupAbortRef = useRef(null)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange

  // Coordinates -> address. Always ends (done, none or failed): the request has a timeout,
  // and a failure keeps the coordinates so the person can continue.
  const lookup = useCallback(async (loc) => {
    const n = selectionRef.current
    lookupAbortRef.current?.abort()
    const controller = new AbortController()
    lookupAbortRef.current = controller
    try {
      const { address, inServiceArea } = await reverseGeocode(loc.lat, loc.lng, controller.signal)
      if (n !== selectionRef.current) return
      onChangeRef.current({ ...loc, address, inServiceArea, lookup: address ? 'done' : 'none', lookupMessage: null })
    } catch (err) {
      if (err.name === 'AbortError' || n !== selectionRef.current) return
      onChangeRef.current({ ...loc, lookup: 'failed', lookupMessage: err.message })
    }
  }, [])

  // A place handed in from elsewhere (current location saved earlier, a link) may still need its address
  useEffect(() => {
    if (value && value.lookup === 'pending') lookup(value)
    return () => lookupAbortRef.current?.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function choosePlace(place) {
    selectionRef.current++
    lookupAbortRef.current?.abort()
    setNote(null)
    const loc = fromPlace(place)
    onChangeRef.current(loc)
    if (loc.lookup === 'pending') lookup(loc)
  }

  async function useCurrentLocation() {
    setNote(null)
    const n = ++selectionRef.current
    try {
      const pos = await locate()
      if (n !== selectionRef.current) return // the person searched for a place meanwhile
      if (!insideServiceArea(pos)) {
        setNote(`Your current position seems to be outside ${site.serviceArea.name}. Search for the address instead.`)
        return
      }
      const loc = newLocation({ ...pos, zoom: 17 }, 'gps', 'Your current location')
      onChangeRef.current(loc)
      lookup(loc)
      if (pos.accuracy > 150) {
        setNote(`Your position is approximate (within about ${Math.round(pos.accuracy)} m). Check the map, and add directions to the exact building.`)
      }
    } catch {
      /* the hook's message is shown below */
    }
  }

  function retry() {
    if (!value) return
    selectionRef.current++
    const loc = { ...value, lookup: 'pending', lookupMessage: null }
    onChangeRef.current(loc)
    lookup(loc)
  }

  const zoom = radiusKm ? zoomForRadius(radiusKm) : value?.zoom ?? 16

  return (
    <div className="picker">
      <div className="picker-controls">
        <PlaceSearch label={searchLabel} defaultValue={value?.source === 'search' ? shortName(value) : ''} onPick={choosePlace} />
        <div className="picker-gps">
          <button type="button" className="button button-secondary" onClick={useCurrentLocation} disabled={locating}>
            {locating ? <Loader2 size={18} className="spin" aria-hidden="true" /> : <LocateFixed size={18} aria-hidden="true" />}
            {locating ? 'Finding your location…' : 'Use my current location'}
          </button>
          <span className="field-hint">Your browser asks before sharing your position.</span>
        </div>
        {gpsError && <p className="field-error" role="alert">{gpsError}</p>}
        {note && <p className="picker-note" role="status">{note}</p>}
      </div>

      {value && <AddressCard value={value} onRetry={retry} />}

      <MapPreview
        point={value ? { lat: value.lat, lng: value.lng } : null}
        zoom={zoom}
        title={value ? `Map preview of ${shortName(value)}` : `Map of ${site.serviceArea.name}`}
        note={radiusKm ? `The preview shows the centre of the area; it cannot draw the ${radiusKm} km circle. To move the centre, search again or use your current location.` : null}
        className="picker-map"
      />
    </div>
  )
}

function AddressCard({ value, onRetry }) {
  const outside = value.inServiceArea === false
  return (
    <div className={`address-card ${outside ? 'is-warning' : ''}`} aria-live="polite">
      <MapPin size={20} aria-hidden="true" className="address-card-icon" />
      <div className="address-card-body">
        {value.lookup === 'pending' ? (
          <p className="address-card-main">
            <Loader2 size={16} className="spin" aria-hidden="true" /> Finding the address…
          </p>
        ) : (
          <p className="address-card-main">{displayAddress(value)}</p>
        )}
        {value.lookup === 'failed' && (
          <p className="field-hint">
            {value.lookupMessage ?? 'The address could not be looked up.'} You can still continue: the exact position is kept.{' '}
            <button type="button" className="link-button" onClick={onRetry}><RotateCw size={14} aria-hidden="true" /> Try again</button>
          </p>
        )}
        {value.lookup === 'none' && <p className="field-hint">No street address is known for this exact spot. The position is kept; add directions so the professional finds you.</p>}
        {outside && (
          <p className="address-card-warning">
            <AlertTriangle size={16} aria-hidden="true" /> {OUTSIDE}
          </p>
        )}
        {value.inServiceArea === null && value.lookup === 'done' && (
          <p className="field-hint">This spot is close to a border. Check on the map that it is in {site.serviceArea.name}.</p>
        )}
        {value.lookup !== 'pending' && !outside && (
          <p className="field-hint">
            <a href={googleMapsLink(value)} target="_blank" rel="noreferrer" className="inline-link">
              Open in Google Maps <ExternalLink size={13} aria-hidden="true" />
            </a>
          </p>
        )}
      </div>
    </div>
  )
}
