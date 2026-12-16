// Request DTOs: places, addresses, service areas and the shared :id parameter.
// Each function lists exactly the fields a client may send and checks them. Only those
// fields, cleaned, reach the controllers (as req.valid); anything else in the request is dropped.
import { createChecker } from '../utils/validate.js';

// GET /api/geocode/search?q=...
export function searchPlacesDto(input) {
  const c = createChecker(input);
  c.string('q', { required: true, min: 3, max: 120, message: 'Enter at least 3 characters to search for a place.' });
  return c;
}

// GET /api/geocode/reverse?lat=..&lng=..
export function reverseGeocodeDto(input) {
  const c = createChecker(input);
  c.coordinates('lat', 'lng');
  return c;
}

// Photon place IDs are not persisted; coordinates and formatted address are enough.
function locationFields(c) {
  c.string('formattedAddress', { max: 300 });
  c.string('placeId', { max: 300 });
}

export function addressDto(input) {
  const c = createChecker(input);
  c.string('label', { required: true, max: 50, message: 'Give this address a name, e.g. Home.' });
  c.string('city', { max: 80 });
  c.string('area', { max: 80 });
  c.string('street', { max: 150 });
  c.string('building', { max: 100 });
  c.string('floor', { max: 20 });
  c.string('apartment', { max: 30 });
  c.string('directions', { max: 500 });
  c.oneOf('source', ['search', 'gps', 'manual']);
  c.boolean('isDefault');
  c.coordinates('lat', 'lng');
  locationFields(c);
  return c;
}

// POST/PATCH /api/providers/me/service-areas
export function serviceAreaDto(input) {
  const c = createChecker(input);
  c.string('label', { required: true, max: 80, message: 'Give this area a short name, e.g. Baabda and Hazmieh.' });
  c.coordinates('lat', 'lng');
  c.number('radiusKm', { required: true, min: 0.5, max: 100 });
  c.string('city', { max: 80 });
  locationFields(c);
  if (c.value.radiusKm !== undefined) c.value.radiusM = Math.round(c.value.radiusKm * 1000);
  return c;
}

export function idParamDto(input) {
  const c = createChecker(input);
  c.number('id', { required: true, min: 1, integer: true });
  return c;
}
