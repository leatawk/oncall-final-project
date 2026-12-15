// Loads and validates environment variables once, at startup.
// Every other file imports `env` from here instead of reading process.env.
import dotenv from 'dotenv';

dotenv.config({ quiet: true });

function required(name) {
  const value = process.env[name];
  if (value === undefined || value.trim() === '') {
    throw new Error(`Missing required environment variable: ${name} (see .env.example)`);
  }
  return value;
}

function toPort(name, fallback) {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isInteger(value) || value < 1 || value > 65535) {
    throw new Error(`Environment variable ${name} must be a valid port number`);
  }
  return value;
}

const isProduction = process.env.NODE_ENV === 'production';
const jwtSecret = required('JWT_SECRET');
if (jwtSecret.length < 32 || jwtSecret.startsWith('replace_with')) {
  throw new Error('JWT_SECRET must be a random string of at least 32 characters (see .env.example)');
}

export const env = Object.freeze({
  nodeEnv: process.env.NODE_ENV ?? 'development',
  isProduction,
  port: toPort('PORT', 5000),
  clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173',
  db: Object.freeze({
    host: process.env.PGHOST ?? 'localhost',
    port: toPort('PGPORT', 5432),
    database: required('PGDATABASE'),
    user: required('PGUSER'),
    password: required('PGPASSWORD'),
  }),
  auth: Object.freeze({
    jwtSecret,
    jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
    cookieName: 'oncall_session',
    bcryptRounds: 12,
  }),
  // Coordinates outside this box are rejected (initial market: Lebanon).
  serviceBounds: Object.freeze({ minLat: 33.0, maxLat: 34.75, minLng: 35.05, maxLng: 36.7 }),
});
