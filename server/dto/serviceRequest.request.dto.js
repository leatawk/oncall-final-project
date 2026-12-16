// Request DTOs: a customer's service request.
// Each function lists exactly the fields a client may send and checks them. Only those
// fields, cleaned, reach the controllers (as req.valid); anything else in the request is dropped.
import { createChecker } from '../utils/validate.js';

export function createRequestDto(input) {
  const c = createChecker(input);
  c.number('subcategoryId', { required: true, min: 1, integer: true });
  c.string('title', { required: true, min: 3, max: 120 });
  c.string('description', { required: true, min: 10, max: 4000, message: 'Describe what you need in at least 10 characters.' });
  c.number('addressId', { min: 1, integer: true });
  if (!input.addressId) {
    c.coordinates('lat', 'lng');
    c.string('locationLabel', { max: 200 });
    c.string('locationAddress', { max: 300 });
    c.string('locationPlaceId', { max: 300, pattern: /^[A-Za-z0-9_-]+$/, message: 'Invalid place ID.' });
  }
  c.date('preferredStart');
  c.date('preferredEnd');
  c.boolean('isFlexible');
  c.number('budgetMax', { min: 0, max: 1000000 });
  c.oneOf('currency', ['USD', 'LBP']);

  const v = c.value;
  if (v.preferredStart && v.preferredStart < new Date(Date.now() - 5 * 60 * 1000)) {
    c.fail('preferredStart', 'Choose a time in the future.');
  }
  if (v.preferredStart && v.preferredEnd && v.preferredEnd <= v.preferredStart) {
    c.fail('preferredEnd', 'The end time must be after the start time.');
  }

  if (input.providerIds !== undefined) {
    const ids = Array.isArray(input.providerIds) ? input.providerIds.map(Number) : [];
    if (ids.length === 0 || ids.length > 10 || ids.some((n) => !Number.isInteger(n) || n < 1)) {
      c.fail('providerIds', 'Choose between 1 and 10 professionals.');
    } else {
      v.providerIds = [...new Set(ids)];
    }
  }
  return c;
}
