// The one Google Maps preview used across OnCall (home page, location picker, search
// results, service areas). It is a keyless Google Maps iframe: it shows a pin on the chosen
// coordinates and can be panned and zoomed, but the page cannot see clicks or drags inside
// it, so places are always chosen with the search box or "Use my current location".
import { useEffect, useState } from 'react'
import { Loader2, ExternalLink, MapPin } from 'lucide-react'
import { googleEmbedUrl, googleMapsLink } from './mapSetup.js'

const SLOW_MS = 12000

export default function MapPreview({ point = null, zoom, title = 'Map preview', placeName = null, className = '', note = null, action = null }) {
  const src = googleEmbedUrl(point, zoom)
  const [state, setState] = useState('loading') // loading | ready | slow

  useEffect(() => {
    setState('loading')
    const timer = setTimeout(() => setState((s) => (s === 'loading' ? 'slow' : s)), SLOW_MS)
    return () => clearTimeout(timer)
  }, [src])

  return (
    <figure className={`map-preview ${className}`}>
      {(placeName || action) && (
        <figcaption className="map-preview-head">
          <span className="map-preview-place">
            <MapPin size={18} aria-hidden="true" />
            <span aria-live="polite">{placeName ?? 'All of Lebanon'}</span>
          </span>
          {action}
        </figcaption>
      )}
      <div className="map-preview-frame">
        <iframe
          key={src}
          src={src}
          title={title}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          onLoad={() => setState('ready')}
        />
        {state !== 'ready' && (
          <div className="map-preview-status" role="status">
            {state === 'loading' ? (
              <>
                <Loader2 size={20} className="spin" aria-hidden="true" /> Loading the map…
              </>
            ) : (
              <>
                <p>The map preview is taking long to load. Your place is still selected.</p>
                {point && (
                  <a href={googleMapsLink(point)} target="_blank" rel="noreferrer" className="inline-link">
                    Open it in Google Maps <ExternalLink size={14} aria-hidden="true" />
                  </a>
                )}
              </>
            )}
          </div>
        )}
      </div>
      <p className="map-preview-note">
        {note ?? 'Preview only: to change the place, search again or use your current location.'}{' '}
        Map: Google Maps. Address search: Photon, ©{' '}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors.
      </p>
    </figure>
  )
}
