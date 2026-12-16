// Request DTOs: quotations, accepting one, finishing or cancelling a booking, booking reviews.
// Each function lists exactly the fields a client may send and checks them. Only those
// fields, cleaned, reach the controllers (as req.valid); anything else in the request is dropped.
// Quotations (provider), accepting one (customer), finishing or cancelling a booking, reviews.
import { createChecker } from '../utils/validate.js';

export function quotationDto(input) {
  const c = createChecker(input);
  c.number('price', { required: true, min: 0, max: 100000 });
  c.date('start', { required: true });
  c.number('durationHours', { required: true, min: 0.5, max: 72 });
  c.string('message', { max: 2000 });
  const v = c.value;
  if (v.start && v.start.getTime() < Date.now() - 60 * 60 * 1000) c.fail('start', 'Choose a time in the future.');
  if (v.start && v.durationHours) v.end = new Date(v.start.getTime() + v.durationHours * 3600 * 1000);
  if (v.price !== undefined) v.price = Math.round(v.price * 100) / 100;
  return c;
}

export function acceptParamsDto(input) {
  const c = createChecker(input);
  c.number('id', { required: true, min: 1, integer: true });
  c.number('quotationId', { required: true, min: 1, integer: true });
  return c;
}

export function cancelDto(input) {
  const c = createChecker(input);
  c.string('reason', { required: true, min: 3, max: 500, message: 'Tell the other side briefly why (at least 3 characters).' });
  return c;
}

export function reviewDto(input) {
  const c = createChecker(input);
  c.number('rating', { required: true, min: 1, max: 5, integer: true });
  if (c.errors.rating) c.errors.rating = 'Choose from 1 to 5 stars.';
  c.string('comment', { required: true, min: 10, max: 2000, message: 'Describe your experience in a few words (at least 10 characters).' });
  return c;
}
