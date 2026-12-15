// Request limits per IP address, to slow down password guessing and abuse.
import rateLimit from 'express-rate-limit';

const message = (text) => ({ error: { message: text } });

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: message('Too many login attempts. Please wait 15 minutes and try again.'),
});

// Location search and reverse geocoding use the public Photon service. Keep a modest
// per-IP limit so the shared community endpoint is not overwhelmed.
export const geocodeLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: message('Too many address lookups. Please wait a minute and try again.'),
});

export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: message('Too many requests. Please slow down.'),
});
