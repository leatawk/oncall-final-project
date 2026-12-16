// Request DTOs: reviews written from a business profile.
// Each function lists exactly the fields a client may send and checks them. Only those
// fields, cleaned, reach the controllers (as req.valid); anything else in the request is dropped.
// A review written from a business profile: stars, comment and (optionally) the service used.
import { createChecker } from '../utils/validate.js';

export function reviewBodyDto(input) {
  const c = createChecker(input);
  c.number('rating', { required: true, min: 1, max: 5, integer: true });
  if (c.errors.rating) c.errors.rating = 'Choose from 1 to 5 stars.';
  c.string('comment', { required: true, min: 10, max: 2000, message: 'Describe your experience in a few words (at least 10 characters).' });
  c.number('subcategoryId', { min: 1, integer: true });
  return c;
}
