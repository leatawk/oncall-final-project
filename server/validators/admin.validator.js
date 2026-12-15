import { createChecker } from '../utils/validate.js';

export function providerListValidator(input) {
  const c = createChecker(input);
  c.oneOf('status', ['pending', 'verified', 'rejected', 'suspended', 'all']);
  c.string('q', { max: 80 });
  return c;
}

export function providerStatusValidator(input) {
  const c = createChecker(input);
  c.oneOf('status', ['verified', 'rejected', 'suspended'], { required: true });
  c.string('reason', { max: 500 });
  if (['rejected', 'suspended'].includes(c.value.status) && (!c.value.reason || c.value.reason.length < 5)) {
    c.fail('reason', 'Tell the business owner why (at least 5 characters).');
  }
  return c;
}

export function reviewListValidator(input) {
  const c = createChecker(input);
  c.boolean('hidden');
  c.number('page', { min: 1, max: 1000, integer: true });
  return c;
}

export function reviewVisibilityValidator(input) {
  const c = createChecker(input);
  if (typeof input.hidden !== 'boolean') c.fail('hidden', 'Must be true or false.');
  else c.value.hidden = input.hidden;
  c.string('reason', { max: 500 });
  if (c.value.hidden && (!c.value.reason || c.value.reason.length < 5)) c.fail('reason', 'Give a short reason for hiding it (at least 5 characters).');
  return c;
}
