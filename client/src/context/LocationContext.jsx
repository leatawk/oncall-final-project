// The place the visitor is searching around: { lat, lng, label, source, zoom, address }.
// Remembered in this browser only, as a convenience, and for 30 days at most (coordinates
// that come from address search are refreshed regularly). Saved addresses live in PostgreSQL.
import { createContext, useCallback, useContext, useMemo, useState } from 'react'

const STORAGE_KEY = 'oncall.searchLocation'
const MAX_AGE_MS = 30 * 24 * 3600 * 1000
const LocationContext = createContext(null)

function readStored() {
  try {
    const v = JSON.parse(localStorage.getItem(STORAGE_KEY))
    if (v && Number.isFinite(v.lat) && Number.isFinite(v.lng) && Date.now() - (v.savedAt ?? 0) < MAX_AGE_MS) return v
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    /* storage unavailable or invalid */
  }
  return null
}

export function LocationProvider({ children }) {
  const [location, setLocationState] = useState(readStored)

  const setLocation = useCallback((next) => {
    const valid = next && Number.isFinite(next.lat) && Number.isFinite(next.lng)
    const value = valid
      ? { lat: next.lat, lng: next.lng, label: next.label, source: next.source, zoom: next.zoom ?? null, address: next.address ?? null, savedAt: Date.now() }
      : null
    setLocationState(value)
    try {
      if (value) localStorage.setItem(STORAGE_KEY, JSON.stringify(value))
      else localStorage.removeItem(STORAGE_KEY)
    } catch {
      /* ignore */
    }
  }, [])

  const value = useMemo(() => ({ location, setLocation }), [location, setLocation])
  return <LocationContext.Provider value={value}>{children}</LocationContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSearchLocation() {
  const ctx = useContext(LocationContext)
  if (!ctx) throw new Error('useSearchLocation must be used inside <LocationProvider>')
  return ctx
}
