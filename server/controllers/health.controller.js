// GET /api/health — proves the chain React -> Express -> PostgreSQL -> PostGIS.
import { checkDatabase } from '../config/database.js';
import { env } from '../config/env.js';
import { isConfigured } from '../services/geocoding.service.js';

export async function getHealth(_req, res) {
  const startedAt = Date.now();
  const api = { uptimeSeconds: Math.round(process.uptime()), environment: env.nodeEnv };
  // No Google API key is required: Photon handles search/reverse geocoding.
  const maps = { geocodingConfigured: isConfigured(), geocodingProvider: 'Photon / OpenStreetMap', mapPreviewProvider: 'Google Maps iframe' };

  try {
    const db = await checkDatabase();
    res.json({
      status: 'ok',
      api,
      maps,
      database: { connected: true, ...db, latencyMs: Date.now() - startedAt },
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error('[health] Database check failed:', err.message);
    res.status(503).json({
      status: 'degraded',
      api,
      maps,
      database: {
        connected: false,
        error: env.isProduction ? 'Database unreachable' : err.message,
      },
      timestamp: new Date().toISOString(),
    });
  }
}
