// Search results: a Google Maps preview of the area being searched. The keyless Google
// iframe can show one place only, so the professionals themselves are listed under it.
import MapPreview from './MapPreview.jsx'
import { zoomForRadius } from './mapSetup.js'

export default function ProvidersMap({ center, label, radiusM }) {
  return (
    <MapPreview
      point={center}
      zoom={radiusM ? zoomForRadius(radiusM / 1000) : 13}
      placeName={center ? label ?? 'Selected location' : null}
      title="Map preview of the search area"
      note="The preview shows the centre of your search; matching professionals are listed below it."
      className="map-results"
    />
  )
}
