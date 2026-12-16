// Request DTOs: sign-up and log-in.
// Each function lists exactly the fields a client may send and checks them. Only those
// fields, cleaned, reach the controllers (as req.valid); anything else in the request is dropped.
import { createChecker, EMAIL_PATTERN } from '../utils/validate.js';
import { PHONE_PATTERN } from './business.request.dto.js';

export function registerDto(input) {
  const c = createChecker(input);
  c.oneOf('role', ['customer', 'provider'], { required: true });
  c.string('fullName', { required: true, min: 2, max: 120, message: 'Enter your full name.' });
  c.string('email', { required: true, max: 254, pattern: EMAIL_PATTERN, message: 'Enter a valid email address.' });
  c.string('phone', { max: 20, pattern: /^\+?[0-9 ]{7,20}$/, message: 'Enter a valid phone number, e.g. +961 3 123 456.' });
  // bcrypt only uses the first 72 bytes, so longer passwords are rejected
  const pw = input.password;
  if (typeof pw !== 'string' || pw.length < 8) c.fail('password', 'Use at least 8 characters.');
  else if (Buffer.byteLength(pw) > 72) c.fail('password', 'Use at most 72 characters.');
  else if (!/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) c.fail('password', 'Use at least one letter and one number.');
  else c.value.password = pw;

  if (input.role === 'provider') {
    // The business name and its category are separate: the business is listed INSIDE an
    // existing category, with the services it offers from that category.
    c.oneOf('providerType', ['individual', 'business'], { required: true });
    c.string('displayName', { required: true, min: 2, max: 120, message: 'Enter the business name customers will see.' });
    c.number('categoryId', { required: true, min: 1, integer: true });
    if (c.errors.categoryId) c.errors.categoryId = 'Choose the category your business belongs to.';
    const ids = Array.isArray(input.subcategoryIds) ? [...new Set(input.subcategoryIds.map(Number))] : [];
    if (ids.length === 0 || ids.some((id) => !Number.isInteger(id) || id < 1)) c.fail('subcategoryIds', 'Choose at least one service you offer.');
    else if (ids.length > 20) c.fail('subcategoryIds', 'Choose at most 20 services.');
    else c.value.subcategoryIds = ids;
    c.string('businessPhone', { required: true, max: 20, pattern: PHONE_PATTERN, message: 'Enter a phone number customers can call, e.g. +961 3 123 456.' });
    c.string('city', { max: 80 });
  }
  if (c.value.email) c.value.email = c.value.email.toLowerCase();
  return c;
}

export function loginDto(input) {
  const c = createChecker(input);
  c.string('email', { required: true, max: 254, pattern: EMAIL_PATTERN, message: 'Enter a valid email address.' });
  if (typeof input.password !== 'string' || input.password.length === 0) c.fail('password', 'Enter your password.');
  else c.value.password = input.password.slice(0, 200);
  if (c.value.email) c.value.email = c.value.email.toLowerCase();
  return c;
}
