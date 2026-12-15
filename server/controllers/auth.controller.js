import { env } from '../config/env.js';
import * as auth from '../services/auth.service.js';

const cookieOptions = () => ({
  httpOnly: true, // JavaScript in the page cannot read it (protects against XSS token theft)
  sameSite: 'lax',
  secure: env.isProduction,
  path: '/',
});

// A session cookie (no maxAge): the browser deletes it when it closes, so nobody is logged in
// automatically the next time. The token inside still expires after JWT_EXPIRES_IN as a hard limit.
// (The website also logs out when its last tab is closed: see client/src/context/AuthContext.jsx.)
function startSession(res, user) {
  res.cookie(env.auth.cookieName, auth.signToken(user), cookieOptions());
}

export async function register(req, res) {
  const user = await auth.register(req.valid);
  startSession(res, user);
  res.status(201).json({ user: user.toPublic() });
}

export async function login(req, res) {
  const user = await auth.login(req.valid.email, req.valid.password);
  startSession(res, user);
  res.json({ user: user.toPublic() });
}

export function logout(_req, res) {
  res.clearCookie(env.auth.cookieName, cookieOptions());
  res.status(204).end();
}

export async function me(req, res) {
  const user = await auth.currentUser(req.user.id);
  res.json({ user: user.toPublic() });
}
