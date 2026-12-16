// Request DTOs: administration (business list and status, review list and visibility).
// Each function lists exactly the fields a client may send and checks them. Only those
// fields, cleaned, reach the controllers (as req.valid); anything else in the request is dropped.
import { createChecker } from '../utils/validate.js';

export function providerListDto(input) {
  const c = createChecker(input);
  c.oneOf('status', ['pending', 'verified', 'rejected', 'suspended', 'all']);
  c.string('q', { max: 80 });
  return c;
}

export function providerStatusDto(input) {
  const c = createChecker(input);
  c.oneOf('status', ['verified', 'rejected', 'suspended'], { required: true });
  c.string('reason', { max: 500 });
  if (['rejected', 'suspended'].includes(c.value.status) && (!c.value.reason || c.value.reason.length < 5)) {
    c.fail('reason', 'Tell the business owner why (at least 5 characters).');
  }
  return c;
}

export function reviewListDto(input) {
  const c = createChecker(input);
  c.boolean('hidden');
  c.number('page', { min: 1, max: 1000, integer: true });
  return c;
}

export function reviewVisibilityDto(input) {
  const c = createChecker(input);
  if (typeof input.hidden !== 'boolean') c.fail('hidden', 'Must be true or false.');
  else c.value.hidden = input.hidden;
  c.string('reason', { max: 500 });
  if (c.value.hidden && (!c.value.reason || c.value.reason.length < 5)) c.fail('reason', 'Give a short reason for hiding it (at least 5 characters).');
  return c;
}
