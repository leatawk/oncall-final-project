// Runs every database/seeds/*.sql file in order. Seeds are written to be
// idempotent (ON CONFLICT DO NOTHING), so running this twice is safe.
// Usage (from the server folder):  npm run db:seed
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool, withTransaction } from '../config/database.js';

const seedsDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'seeds');

async function seed() {
  const files = (await fs.readdir(seedsDir)).filter((f) => f.endsWith('.sql')).sort();
  for (const file of files) {
    const sql = await fs.readFile(path.join(seedsDir, file), 'utf8');
    console.log(`[seed] Running ${file} ...`);
    await withTransaction((client) => client.query(sql));
  }
  console.log(`[seed] ${files.length} seed file(s) completed.`);
}

seed()
  .catch((err) => {
    console.error(`[seed] Failed: ${err.message}`);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
