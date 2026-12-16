// Request DTOs: a business's own listing (details, services and prices, hours, logo).
// Each function lists exactly the fields a client may send and checks them. Only those
// fields, cleaned, reach the controllers (as req.valid); anything else in the request is dropped.
// Validation for a provider's own business listing: details, services and prices,
// opening hours and logo.
import { createChecker, EMAIL_PATTERN } from '../utils/validate.js';

export const PHONE_PATTERN = /^\+?[0-9 ]{7,20}$/;
const PHONE_MESSAGE = 'Enter a valid phone number, e.g. +961 3 123 456.';
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export function businessProfileDto(input) {
  const c = createChecker(input);
  c.string('displayName', { required: true, min: 2, max: 120, message: 'Enter the business name customers will see.' });
  c.oneOf('providerType', ['individual', 'business'], { required: true });
  c.number('categoryId', { required: true, min: 1, integer: true });
  c.string('bio', { max: 2000 });
  c.number('yearsExperience', { min: 0, max: 70, integer: true });
  c.string('businessPhone', { required: true, max: 20, pattern: PHONE_PATTERN, message: PHONE_MESSAGE });
  c.string('whatsapp', { max: 20, pattern: PHONE_PATTERN, message: PHONE_MESSAGE });
  c.string('contactEmail', { max: 254, pattern: EMAIL_PATTERN, message: 'Enter a valid email address.' });
  c.string('website', { max: 300, pattern: /^https?:\/\/\S+\.\S+$/i, message: 'Enter the full address, starting with https://' });
  c.string('city', { max: 80 });
  c.boolean('acceptsRequests');
  return c;
}

// [{ subcategoryId, pricingType, basePrice, description }]
export function businessServicesDto(input) {
  const c = createChecker(input);
  const list = input.services;
  if (!Array.isArray(list) || list.length === 0) {
    c.fail('services', 'Choose at least one service you offer.');
    return c;
  }
  if (list.length > 20) {
    c.fail('services', 'You can list at most 20 services.');
    return c;
  }
  const seen = new Set();
  const services = [];
  list.forEach((s, i) => {
    const id = Number(s?.subcategoryId);
    if (!Number.isInteger(id) || id < 1) return c.fail(`services.${i}`, 'Unknown service.');
    if (seen.has(id)) return c.fail(`services.${i}`, 'This service is listed twice.');
    seen.add(id);
    const pricingType = s.pricingType ?? 'quote';
    if (!['fixed', 'hourly', 'quote'].includes(pricingType)) return c.fail(`services.${i}`, 'Choose how you charge.');
    let basePrice = null;
    if (pricingType !== 'quote') {
      basePrice = Number(s.basePrice);
      if (s.basePrice === '' || s.basePrice === null || !Number.isFinite(basePrice) || basePrice <= 0 || basePrice > 100000) {
        return c.fail(`services.${i}`, 'Enter a price in USD, or choose "Price on request".');
      }
      basePrice = Math.round(basePrice * 100) / 100;
    }
    const description = typeof s.description === 'string' ? s.description.trim().slice(0, 300) : null;
    services.push({ subcategoryId: id, pricingType, basePrice, description: description || null });
  });
  c.value.services = services;
  return c;
}

// [{ weekday 0-6 (0 = Sunday), start 'HH:MM', end 'HH:MM' }]
export function businessHoursDto(input) {
  const c = createChecker(input);
  const list = input.hours;
  if (!Array.isArray(list) || list.length > 21) {
    c.fail('hours', 'Send the opening hours as a list (at most 3 time ranges per day).');
    return c;
  }
  const hours = [];
  list.forEach((h, i) => {
    const weekday = Number(h?.weekday);
    if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) return c.fail(`hours.${i}`, 'Unknown day.');
    if (!TIME_PATTERN.test(h.start ?? '') || !TIME_PATTERN.test(h.end ?? '')) return c.fail(`hours.${i}`, 'Use times like 08:00.');
    if (h.start >= h.end) return c.fail(`hours.${i}`, 'The closing time must be after the opening time.');
    hours.push({ weekday, start: h.start, end: h.end });
  });
  // No overlapping ranges on the same day
  for (const a of hours) {
    for (const b of hours) {
      if (a !== b && a.weekday === b.weekday && a.start < b.end && b.start < a.end) {
        c.fail('hours', 'Two time ranges overlap on the same day.');
      }
    }
  }
  c.value.hours = hours;
  return c;
}

// { image: 'data:image/png;base64,...' }. The type is checked again from the file's own bytes.
const MAX_LOGO_BYTES = 512 * 1024;
export function logoDto(input) {
  const c = createChecker(input);
  const m = typeof input.image === 'string' && input.image.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!m) {
    c.fail('image', 'Choose a PNG, JPEG or WebP image.');
    return c;
  }
  const bytes = Buffer.from(m[2], 'base64');
  const realType = sniffImage(bytes);
  if (!realType || realType !== m[1]) c.fail('image', 'This file is not a valid PNG, JPEG or WebP image.');
  else if (bytes.length > MAX_LOGO_BYTES) c.fail('image', 'The image is too large (at most 512 KB).');
  else c.value.logo = { bytes, mime: realType };
  return c;
}

function sniffImage(b) {
  if (b.length > 8 && b[0] === 0x89 && b.toString('ascii', 1, 4) === 'PNG') return 'image/png';
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length > 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

// The automatic reply: on or off, and the business's own text (empty = the default text)
export function autoReplyDto(input) {
  const c = createChecker(input);
  c.boolean('enabled');
  if (c.value.enabled === undefined && !c.errors.enabled) c.errors.enabled = 'Choose whether automatic replies are on or off.';
  c.string('message', { max: 1000, message: 'Keep the automatic reply under 1000 characters.' });
  return c;
}
