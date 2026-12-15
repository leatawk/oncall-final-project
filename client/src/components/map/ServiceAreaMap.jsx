// A professional's work area on their profile: a preview centred on their (first) area.
// The list of areas with their distances is shown next to it, since the keyless Google
// iframe cannot draw circles.
import MapPreview from './MapPreview.jsx'
import { zoomForRadius } from './mapSetup.js'

export default function ServiceAreaMap({ areas = [] }) {
  const first = areas[0]
  return (
    <MapPreview
      point={first?.center ?? null}
      zoom={first ? zoomForRadius(first.radiusMeters / 1000) : 8}
      title="Map preview of where this professional works"
      note={first ? 'The preview shows the centre of their main area. All areas are listed here.' : null}
      className="map-area"
    />
  )
}
