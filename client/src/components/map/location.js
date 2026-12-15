// The shape of a chosen place, shared by the location picker and the pages that save it.
//
//   { lat, lng, source: 'search' | 'gps' | 'manual', zoom,
//     address: { formattedAddress, placeId, street, area, city, shortLabel, countryCode } | null,
//     hint: text shown until the address is known (not saved),
//     lookup: 'pending' | 'done' | 'none' | 'failed', lookupMessage,
//     inServiceArea: true (in Lebanon) | false (another country) | null (could not tell) }
import { insideServiceArea } from './mapSetup.js'

const round7 = (n) => Math.round(n * 1e7) / 1e7

// Coordinates whose address still has to be looked up (current location, a link, a saved search)
export function newLocation({ lat, lng, zoom }, source, hint = null) {
  return { lat: round7(lat), lng: round7(lng), zoom: zoom ?? null, source, address: null, hint, lookup: 'pending', lookupMessage: null, inServiceArea: null }
}

// A suggestion picked from the address search already carries its address: no second lookup
export function fromPlace(place) {
  const lb = place.address?.countryCode ? place.address.countryCode === 'LB' : null
  return {
    lat: round7(place.lat),
    lng: round7(place.lng),
    zoom: place.zoom ?? null,
    source: 'search',
    address: place.address ?? null,
    hint: place.label,
    lookup: place.address ? 'done' : 'pending',
    lookupMessage: null,
    inServiceArea: lb,
  }
}

// The search location remembered in this browser (LocationContext) -> a place to edit
export function fromSearchLocation(loc) {
  if (!loc) return null
  if (loc.address) return { ...fromPlace({ ...loc, label: loc.label }), source: loc.source ?? 'search' }
  return newLocation(loc, loc.source ?? 'search', loc.label)
}

// A saved address or service area coming back from the API, ready to edit
export function fromSaved(a) {
  if (!a) return null
  return {
    lat: a.lat,
    lng: a.lng,
    zoom: null,
    source: a.source ?? 'manual',
    address: a.formattedAddress
      ? { formattedAddress: a.formattedAddress, placeId: a.placeId, street: a.street ?? null, area: a.area ?? null, city: a.city ?? null, shortLabel: [a.area ?? a.street, a.city].filter(Boolean).join(', ') || null }
      : null,
    hint: a.label ?? null,
    lookup: a.formattedAddress ? 'done' : 'none',
    lookupMessage: null,
    inServiceArea: true,
  }
}

// What the search location context keeps: enough to show the place again without a lookup
export function toSearchLocation(loc) {
  return { lat: loc.lat, lng: loc.lng, zoom: loc.zoom ?? null, label: shortName(loc), source: loc.source, address: loc.address ?? null }
}

export function displayAddress(loc) {
  return loc?.address?.formattedAddress ?? loc?.hint ?? 'Selected location'
}

export function shortName(loc) {
  return loc?.address?.shortLabel ?? loc?.hint ?? 'Selected location'
}

// Fields the API stores with an address, request or service area
export function locationFields(loc) {
  return {
    lat: loc.lat,
    lng: loc.lng,
    source: loc.source,
    formattedAddress: loc.address?.formattedAddress ?? undefined,
    placeId: loc.address?.placeId ?? undefined,
    city: loc.address?.city ?? undefined,
    area: loc.address?.area ?? undefined,
    street: loc.address?.street ?? undefined,
  }
}

export const validCoordinates = (loc) =>
  Boolean(loc) && Number.isFinite(loc.lat) && Number.isFinite(loc.lng) && insideServiceArea(loc)

// Ready to save: real coordinates inside the served area, no address lookup still running,
// and not known to be in another country. A failed lookup does NOT block: the coordinates
// are valid on their own, and the person can add directions.
export function locationReady(loc) {
  return validCoordinates(loc) && loc.lookup !== 'pending' && loc.inServiceArea !== false
}

// Why a place cannot be used yet, in words for the person (null when it can)
export function locationProblem(loc) {
  if (!loc) return 'Choose the place first: search for the address or use your current location.'
  if (!validCoordinates(loc)) return 'This location is not valid or is outside Lebanon. Choose the place again.'
  if (loc.lookup === 'pending') return 'One moment: the address is still being looked up.'
  if (loc.inServiceArea === false) return 'This place is outside Lebanon. OnCall currently works in Lebanon only.'
  return null
}
