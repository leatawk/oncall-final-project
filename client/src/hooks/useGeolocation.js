// Browser Geolocation API. No key needed. Handles permission denial and
// unavailable GPS with plain-language messages; manual pin selection always remains possible.
import { useCallback, useState } from 'react'

const MESSAGES = {
  1: 'Location access is turned off for this site. Allow it in your browser settings, or search for the address instead.',
  2: 'Your position could not be determined. Search for your area or place the pin on the map.',
  3: 'Finding your location took too long. Try again, or search for your area instead.',
}

export function useGeolocation() {
  const [status, setStatus] = useState('idle') // idle | locating | done | error
  const [error, setError] = useState(null)

  const locate = useCallback(() => {
    return new Promise((resolve, reject) => {
      if (!window.isSecureContext) {
        const msg = 'Your current location can only be used on a secure (https) page. Search for the address instead.'
        setStatus('error')
        setError(msg)
        reject(new Error(msg))
        return
      }
      if (!('geolocation' in navigator)) {
        const msg = 'This browser cannot share your location. Search for your area instead.'
        setStatus('error')
        setError(msg)
        reject(new Error(msg))
        return
      }
      setStatus('locating')
      setError(null)
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setStatus('done')
          resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy })
        },
        (err) => {
          const msg = MESSAGES[err.code] ?? 'Your location is not available right now.'
          setStatus('error')
          setError(msg)
          reject(new Error(msg))
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
      )
    })
  }, [])

  return { locate, status, error, locating: status === 'locating' }
}
