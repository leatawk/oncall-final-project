// Small validation helpers used by every request DTO (dto/*.request.dto.js).
// Each request DTO returns { value, errors }: value holds the cleaned data,
// errors maps field names to messages the frontend can show next to inputs.
import { env } from '../config/env.js';

export function createChecker(input = {}) {
  const errors = {};
  const value = {};
  const fail = (field, message) => {
    if (!errors[field]) errors[field] = message;
  };

  const raw = (field) => input[field];
  const isEmpty = (v) => v === undefined || v === null || (typeof v === 'string' && v.trim() === '');

  return {
    errors,
    value,
    fail,
    string(field, { required = false, min = 0, max = 1000, pattern, message, as = field } = {}) {
      const v = raw(field);
      if (isEmpty(v)) {
        if (required) fail(field, message ?? 'This field is required.');
        return;
      }
      if (typeof v !== 'string') return fail(field, 'Must be text.');
      const s = v.trim();
      if (s.length < min) return fail(field, `Must be at least ${min} characters.`);
      if (s.length > max) return fail(field, `Must be at most ${max} characters.`);
      if (pattern && !pattern.test(s)) return fail(field, message ?? 'Invalid format.');
      value[as] = s;
    },
    number(field, { required = false, min = -Infinity, max = Infinity, integer = false, as = field } = {}) {
      const v = raw(field);
      if (isEmpty(v)) {
        if (required) fail(field, 'This field is required.');
        return;
      }
      const n = Number(v);
      if (!Number.isFinite(n)) return fail(field, 'Must be a number.');
      if (integer && !Number.isInteger(n)) return fail(field, 'Must be a whole number.');
      if (n < min || n > max) return fail(field, `Must be between ${min} and ${max}.`);
      value[as] = n;
    },
    oneOf(field, options, { required = false, as = field } = {}) {
      const v = raw(field);
      if (isEmpty(v)) {
        if (required) fail(field, 'This field is required.');
        return;
      }
      if (!options.includes(v)) return fail(field, `Must be one of: ${options.join(', ')}.`);
      value[as] = v;
    },
    boolean(field, { as = field } = {}) {
      const v = raw(field);
      if (isEmpty(v)) return;
      if (v === true || v === 'true' || v === '1') value[as] = true;
      else if (v === false || v === 'false' || v === '0') value[as] = false;
      else fail(field, 'Must be true or false.');
    },
    date(field, { required = false, as = field } = {}) {
      const v = raw(field);
      if (isEmpty(v)) {
        if (required) fail(field, 'This field is required.');
        return;
      }
      const d = new Date(v);
      if (Number.isNaN(d.getTime())) return fail(field, 'Must be a valid date and time.');
      value[as] = d;
    },
    // Latitude/longitude pair. Never trust coordinates from the browser:
    // they must be real numbers inside the area OnCall currently serves.
    coordinates(latField = 'lat', lngField = 'lng', { required = true } = {}) {
      const lat = raw(latField);
      const lng = raw(lngField);
      if (isEmpty(lat) && isEmpty(lng)) {
        if (required) fail(latField, 'Choose a location first.');
        return;
      }
      if (isEmpty(lat) || isEmpty(lng)) {
        return fail(latField, 'The location is incomplete: both latitude and longitude are needed. Choose the place again.');
      }
      // Only plain numbers or numeric text: true, [], {} and "" must not turn into 0 or 1
      const toNumber = (v) => (typeof v === 'number' ? v : typeof v === 'string' && /^\s*-?\d+(\.\d+)?\s*$/.test(v) ? Number(v) : NaN);
      const la = toNumber(lat);
      const ln = toNumber(lng);
      if (!Number.isFinite(la) || !Number.isFinite(ln)) return fail(latField, 'The location is not valid. Choose the place again.');
      if (la < -90 || la > 90 || ln < -180 || ln > 180) return fail(latField, 'The location is not valid. Choose the place again.');
      const b = env.serviceBounds;
      if (la < b.minLat || la > b.maxLat || ln < b.minLng || ln > b.maxLng) {
        return fail(latField, 'This location is outside the area OnCall currently serves (Lebanon).');
      }
      value.lat = Math.round(la * 1e7) / 1e7;
      value.lng = Math.round(ln * 1e7) / 1e7;
    },
  };
}

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const SLUG_PATTERN = /^[a-z0-9-]{1,60}$/;
