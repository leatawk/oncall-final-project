import { env } from '../config/env.js';
import * as auth from '../services/auth.service.js';

const cookieOptions = () => ({
  httpOnly: true, 
  sameSite: 'lax',
  secure: env.isProduction,
  path: '/',
});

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

export async function me(req, res) {  //returns the login user
  const user = await auth.currentUser(req.user.id);
  res.json({ user: user.toPublic() });
}
