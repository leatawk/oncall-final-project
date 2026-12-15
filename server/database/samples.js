// Development sample data, kept apart from the real seeds.
//   npm run db:samples          -> remove old samples, then create them fresh
//   npm run db:samples:remove   -> only remove them
// Every sample account has users.is_sample = TRUE and cannot log in.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from '../config/env.js';
import { pool, withTransaction } from '../config/database.js';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'samples');
const removeOnly = process.argv.includes('--remove');

async function run() {
  if (env.isProduction) throw new Error('Sample data is for development only (NODE_ENV=production).');

  const files = (await fs.readdir(dir)).filter((f) => f.endsWith('.sql')).sort();
  const toRun = removeOnly ? files.filter((f) => f.startsWith('000_')) : files;

  await withTransaction(async (client) => {
    for (const file of toRun) {
      console.log(`[samples] Running ${file} ...`);
      await client.query(await fs.readFile(path.join(dir, file), 'utf8'));
    }
  });

  const { rows } = await pool.query('SELECT count(*) AS n FROM users WHERE is_sample');
  console.log(`[samples] Done. Sample accounts in the database: ${rows[0].n}`);
}

run()
  .catch((err) => {
    console.error(`[samples] Failed: ${err.message}`);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
