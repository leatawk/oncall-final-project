// Registration, login and session tokens.
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { withTransaction } from '../config/database.js';
import * as users from '../repositories/user.repository.js';
import * as business from '../repositories/business.repository.js';
import { HttpError } from '../utils/httpError.js';

// Compared against when the email does not exist, so a wrong email and a
// wrong password take the same time (no hint about which accounts exist).
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', env.auth.bcryptRounds);

export async function register(data) {
  if (await users.findByEmail(data.email)) {
    throw new HttpError(409, 'An account with this email already exists.', {
      fields: { email: 'This email is already registered. Try logging in.' },
    });
  }
  const passwordHash = await bcrypt.hash(data.password, env.auth.bcryptRounds);

  const id = await withTransaction(async (client) => {
    if (data.role !== 'provider') return users.createCustomer(client, { ...data, passwordHash });
    // The business is listed inside an existing category, with services from that category only
    const category = await business.findCategory(client, data.categoryId);
    if (!category) throw new HttpError(400, 'Please choose a valid category.', { fields: { categoryId: 'Unknown category.' } });
    const valid = await business.subcategoriesInCategory(client, data.categoryId, data.subcategoryIds);
    if (valid.length !== data.subcategoryIds.length) {
      throw new HttpError(400, `Choose services from ${category.name}.`, { fields: { subcategoryIds: `Every service must belong to ${category.name}.` } });
    }
    return users.createProvider(client, { ...data, passwordHash });
  });
  return users.findById(id);
}

export async function login(email, password) {
  const user = await users.findByEmail(email);
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) throw new HttpError(401, 'Incorrect email or password.');
  // Sample accounts can log in only in development (database/samples/010_sample_logins.sql)
  if (user.isSample && env.isProduction) throw new HttpError(401, 'Incorrect email or password.');
  await users.touchLastLogin(user.id);
  return user;
}

export function signToken(user) {
  return jwt.sign({ role: user.role }, env.auth.jwtSecret, {
    subject: String(user.id),
    expiresIn: env.auth.jwtExpiresIn,
    algorithm: 'HS256',
  });
}

export async function currentUser(id) {
  const user = await users.findById(id);
  if (!user) throw new HttpError(401, 'Your session has ended. Please log in again.');
  return user;
}
