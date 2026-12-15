// Shared geographic helpers: the area OnCall serves and Google Maps links/previews.
// Google Maps is used only through its keyless iframe preview and normal maps links:
// it shows a place, but a page cannot read clicks or drags inside it.
import { site } from '../../config/site.js'

export const SERVICE_BOUNDS = site.serviceArea.bounds

export function insideServiceArea({ lat, lng }) {
  const b = SERVICE_BOUNDS
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= b.south && lat <= b.north && lng >= b.west && lng <= b.east
}

// Iframe preview: a pin on exactly these coordinates (or the whole country when none chosen)
export function googleEmbedUrl(point, zoom) {
  const qs = new URLSearchParams({ hl: 'en', output: 'embed' })
  if (point) {
    qs.set('q', `${point.lat.toFixed(6)},${point.lng.toFixed(6)}`)
    qs.set('z', String(Math.round(zoom ?? 15)))
  } else {
    qs.set('q', site.serviceArea.name)
    qs.set('z', '8')
  }
  return `https://www.google.com/maps?${qs}`
}

// Opens the place in Google Maps (a normal link, no key needed)
export function googleMapsLink({ lat, lng }) {
  const params = new URLSearchParams({ api: '1', query: `${lat},${lng}` })
  return `https://www.google.com/maps/search/?${params}`
}

// Zoom that fits a circle of this radius into a ~600 px wide preview
export function zoomForRadius(km) {
  const spanDeg = (2 * km) / 111
  return Math.min(16, Math.max(8, Math.floor(Math.log2(843.75 / spanDeg))))
}
