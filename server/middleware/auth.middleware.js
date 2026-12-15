// Reads the httpOnly session cookie and attaches req.user = { id, role }.
//   requireAuth  -> 401 when not logged in
//   optionalAuth -> continues either way (used by public pages)
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { HttpError } from '../utils/httpError.js';

function readUser(req) {
  const token = req.cookies?.[env.auth.cookieName];
  if (!token) return null;
  try {
    const payload = jwt.verify(token, env.auth.jwtSecret, { algorithms: ['HS256'] });
    return { id: Number(payload.sub), role: payload.role };
  } catch {
    return null; // expired or tampered token = logged out
  }
}

export function optionalAuth(req, _res, next) {
  req.user = readUser(req);
  next();
}

export function requireAuth(req, _res, next) {
  req.user = readUser(req);
  if (!req.user) return next(new HttpError(401, 'Please log in to continue.'));
  next();
}
