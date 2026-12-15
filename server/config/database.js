// Single shared PostgreSQL connection pool + transaction helper.
import pg from 'pg';
import { env } from './env.js';

const { Pool, types } = pg;

// BIGINT (type 20) arrives as a string by default. Our ids and counts will
// never exceed Number.MAX_SAFE_INTEGER, so return them as JS numbers.
types.setTypeParser(20, (value) => Number(value));

export const pool = new Pool({
  ...env.db,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
});

pool.on('error', (err) => {
  console.error('[db] Unexpected error on idle client:', err.message);
});

// Simple query. ALWAYS pass user input through `params` ($1, $2, ...),
// never by building SQL strings.
export function query(text, params) {
  return pool.query(text, params);
}

// Runs `work(client)` inside BEGIN/COMMIT; rolls back on any error.
// Used for bookings, quotation acceptance and anything multi-step.
export async function withTransaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackErr) {
      console.error('[db] Rollback failed:', rollbackErr.message);
    }
    throw err;
  } finally {
    client.release();
  }
}

// Used by /api/health and at startup.
export async function checkDatabase() {
  const { rows } = await pool.query(`
    SELECT current_database()               AS database,
           current_setting('server_version') AS postgres_version,
           PostGIS_Lib_Version()             AS postgis_version
  `);
  return rows[0];
}
