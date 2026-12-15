// Address search and reverse geocoding with Photon (https://photon.komoot.io), which is
// built on OpenStreetMap data. No API key is needed. The map itself is a Google Maps
// iframe in the browser; this file never talks to Google.
//
// OpenStreetMap data is © OpenStreetMap contributors (ODbL). The frontend shows that
// attribution wherever these results appear.
import { HttpError } from '../utils/httpError.js';
import { env } from '../config/env.js';

const PHOTON_URL = 'https://photon.komoot.io';
const TIMEOUT_MS = 8000;
const COUNTRY = 'LB';
const b = env.serviceBounds;
const BBOX = `${b.minLng},${b.minLat},${b.maxLng},${b.maxLat}`; // Photon order: minLon,minLat,maxLon,maxLat

// Short-lived memory cache so repeated keystrokes and map reloads do not hit Photon again.
const cache = new Map();
const CACHE_TTL_MS = 10 * 60 * 1000;
function cached(key, compute) {
  const hit = cache.get(key);
  if (hit && hit.expiresAt > Date.now()) return hit.value;
  return compute().then((value) => {
    if (cache.size > 500) cache.clear();
    cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
    return value;
  });
}

async function photon(path, params) {
  const url = new URL(path, PHOTON_URL);
  url.search = new URLSearchParams(params).toString();
  let response;
  try {
    response = await fetch(url, {
      headers: { Accept: 'application/json', 'User-Agent': 'OnCall-University-Project/1.0' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    const timedOut = err.name === 'TimeoutError' || err.name === 'AbortError';
    console.error(`[geocode] Photon ${timedOut ? 'timed out' : 'unreachable'}:`, err.message);
    throw new HttpError(timedOut ? 504 : 502, timedOut
      ? 'Address lookup took too long. Try again in a moment.'
      : 'Address lookup is not available right now. Try again in a moment.', {
      code: timedOut ? 'GEOCODING_TIMEOUT' : 'GEOCODING_UNAVAILABLE',
    });
  }
  if (response.status === 429) {
    console.error('[geocode] Photon rate limit reached');
    throw new HttpError(503, 'Address lookup is busy right now. Try again in a minute.', { code: 'GEOCODING_BUSY' });
  }
  if (!response.ok) {
    console.error('[geocode] Photon returned HTTP', response.status);
    throw new HttpError(502, 'Address lookup is not available right now. Try again in a moment.', { code: 'GEOCODING_UNAVAILABLE' });
  }
  try {
    return await response.json();
  } catch {
    throw new HttpError(502, 'Address lookup returned an unreadable answer. Try again in a moment.', { code: 'GEOCODING_UNAVAILABLE' });
  }
}

const countryOf = (feature) => String(feature?.properties?.countrycode ?? '').toUpperCase() || null;
const tidyRegion = (s) => (s ? s.replace(/\s+Governorate$/i, '') : null);

// How far the Google map preview should zoom in for this result. Photon gives an extent
// ([west, north, east, south]) for areas; points such as houses have none.
const ZOOM_BY_TYPE = { house: 17, street: 16, locality: 15, district: 14, city: 13, county: 11, state: 10, country: 8 };
function zoomFor(p) {
  const e = p.extent;
  if (Array.isArray(e) && e.length === 4 && e.every(Number.isFinite)) {
    const spanLng = Math.abs(e[2] - e[0]);
    const spanLat = Math.abs(e[1] - e[3]) * 1.2;
    const span = Math.max(spanLng, spanLat, 0.002);
    // A ~600 px wide map shows 360 / 2^z * (600 / 256) degrees of longitude at zoom z
    return Math.min(17, Math.max(9, Math.floor(Math.log2(843.75 / span))));
  }
  return ZOOM_BY_TYPE[p.type] ?? 15;
}

// Photon feature -> the place shape OnCall uses everywhere
export function toPlace(feature) {
  const coords = feature?.geometry?.coordinates;
  if (!Array.isArray(coords) || coords.length < 2) return null;
  const lng = Number(coords[0]);
  const lat = Number(coords[1]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const p = feature.properties ?? {};
  const type = p.type ?? null;
  const street = [p.street, p.housenumber].filter(Boolean).join(' ') || (type === 'street' ? p.name : null) || null;
  // A result that IS a town or a neighbourhood carries its name in `name`, not in `city`/`district`
  const city = p.city ?? (type === 'city' ? p.name : null) ?? null;
  const area = p.district ?? p.locality ?? (type === 'district' || type === 'locality' ? p.name : null) ?? null;
  const region = tidyRegion(p.state);
  const name = p.name ?? street ?? area ?? city ?? null;

  const unique = (parts) => parts.filter((part, i, all) => part && all.indexOf(part) === i);
  const formattedAddress = unique([name, street, area, city, p.county, p.state, p.country]).join(', ');
  if (!formattedAddress) return null;
  const shortLabel = unique([name, city ?? area ?? region]).join(', ') || formattedAddress.split(',')[0];

  return {
    id: p.osm_type && p.osm_id ? `${p.osm_type}${p.osm_id}` : null,
    lat,
    lng,
    kind: type,
    zoom: zoomFor(p),
    label: shortLabel,
    primary: name ?? shortLabel,
    secondary: unique([city, area, region]).filter((part) => part !== name).join(', '),
    address: {
      formattedAddress,
      placeId: null, // Photon/OSM ids are not stable enough to store
      street,
      area: area !== city ? area : null,
      city,
      district: p.county ?? null,
      governorate: p.state ?? null,
      countryCode: countryOf(feature),
      shortLabel,
    },
  };
}

// Text -> up to 7 places inside Lebanon, best match first
export async function searchPlaces(query) {
  const q = String(query ?? '').trim().replace(/\s+/g, ' ');
  if (q.length < 3) return { places: [] };
  return cached(`search:${q.toLowerCase()}`, async () => {
    const data = await photon('/api/', { q, limit: '10', lang: 'en', bbox: BBOX });
    const seen = new Set();
    const places = (data.features ?? [])
      .filter((f) => !countryOf(f) || countryOf(f) === COUNTRY)
      .map(toPlace)
      .filter((place) => {
        if (!place) return false;
        const key = place.address.formattedAddress.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, 7);
    return { places };
  });
}

// Coordinates -> address. `inServiceArea` is true when the spot is in Lebanon, false when it is
// clearly in another country, and null when that cannot be told (no data, or right at a border).
export async function reverseGeocode(lat, lng) {
  return cached(`reverse:${lat.toFixed(5)}:${lng.toFixed(5)}`, async () => {
    const data = await photon('/reverse', { lat: String(lat), lon: String(lng), lang: 'en', limit: '3' });
    const features = (data.features ?? []).filter((f) => toPlace(f));
    if (features.length === 0) return { address: null, inServiceArea: null };

    const codes = features.map(countryOf).filter(Boolean);
    const nearest = codes[0] ?? null;
    let inServiceArea = null;
    if (nearest === COUNTRY) inServiceArea = true;
    else if (codes.length && !codes.includes(COUNTRY)) inServiceArea = false;

    const best = features.find((f) => countryOf(f) === COUNTRY) ?? features[0];
    return { address: toPlace(best).address, inServiceArea };
  });
}

// Photon needs no key, so location features are always configured; used by /api/health.
export function isConfigured() {
  return true;
}
