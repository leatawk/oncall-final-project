// Entry point: creates the HTTP server, checks the database, starts listening.
// Socket.IO will attach to `server` in the chat milestone.
import http from 'node:http';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { pool, checkDatabase } from './config/database.js';

const app = createApp();
const server = http.createServer(app);

async function start() {
  try {
    const db = await checkDatabase();
    console.log(
      `[db] Connected to "${db.database}" — PostgreSQL ${db.postgres_version}, PostGIS ${db.postgis_version}`,
    );
  } catch (err) {
    console.error('[db] Initial connection failed:', err.message);
    console.error('[db] The API will still start; /api/health will report the database as unavailable.');
  }

  server.listen(env.port, () => {
    console.log(`[api] OnCall API listening on http://localhost:${env.port}`);
  });
}

function shutdown(signal) {
  console.log(`[api] ${signal} received, shutting down...`);
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

start();
