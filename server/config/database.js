import pg from 'pg';
import { env } from './env.js';

const { Pool, types } = pg;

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

export function query(text, params) {
  return pool.query(text, params);
}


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

export async function checkDatabase() {
  const { rows } = await pool.query(`
    SELECT current_database()               AS database,
           current_setting('server_version') AS postgres_version,
           PostGIS_Lib_Version()             AS postgis_version
  `);
  return rows[0];
}
