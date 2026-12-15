// A provider's coverage areas: circles (centre + radius) inside which they accept requests.
// Provider search and request matching (provider.repository.js) already use this table.
import { query } from '../config/database.js';

const COLUMNS = `id, label, radius_m, formatted_address, place_id, is_active, created_at, updated_at,
  ST_Y(center::geometry) AS lat, ST_X(center::geometry) AS lng`;

export async function listForProvider(providerId) {
  const { rows } = await query(
    `SELECT ${COLUMNS} FROM provider_service_areas WHERE provider_id = $1 AND is_active ORDER BY created_at`,
    [providerId],
  );
  return rows;
}

export async function countActive(client, providerId) {
  const { rows } = await client.query(
    'SELECT count(*)::int AS n FROM provider_service_areas WHERE provider_id = $1 AND is_active',
    [providerId],
  );
  return rows[0].n;
}

export async function insert(client, providerId, a) {
  const { rows } = await client.query(
    `INSERT INTO provider_service_areas (provider_id, label, center, radius_m, formatted_address, place_id)
     VALUES ($1, $2, ST_SetSRID(ST_MakePoint($3, $4), 4326)::geography, $5, $6, $7)
     RETURNING ${COLUMNS}`,
    [providerId, a.label, a.lng, a.lat, a.radiusM, a.formattedAddress ?? null, a.placeId ?? null],
  );
  return rows[0];
}

export async function update(client, providerId, areaId, a) {
  const { rows } = await client.query(
    `UPDATE provider_service_areas
        SET label = $3, center = ST_SetSRID(ST_MakePoint($4, $5), 4326)::geography, radius_m = $6,
            formatted_address = $7, place_id = $8
      WHERE id = $1 AND provider_id = $2 AND is_active
      RETURNING ${COLUMNS}`,
    [areaId, providerId, a.label, a.lng, a.lat, a.radiusM, a.formattedAddress ?? null, a.placeId ?? null],
  );
  return rows[0] ?? null;
}

export async function remove(client, providerId, areaId) {
  const { rowCount } = await client.query(
    'DELETE FROM provider_service_areas WHERE id = $1 AND provider_id = $2',
    [areaId, providerId],
  );
  return rowCount > 0;
}

// Search measures the distance shown to customers from the provider's base location,
// and only lists providers whose base is within the customer's chosen distance. The base
// therefore follows the centre of the provider's first (oldest) active area. With no
// areas left the base is kept: the provider simply no longer matches location searches.
export async function syncBaseLocation(client, providerId, changed = null) {
  await client.query(
    `UPDATE provider_profiles pp
        SET base_location = a.center,
            base_city = CASE WHEN a.id = $2 THEN COALESCE($3, pp.base_city) ELSE pp.base_city END
       FROM (SELECT id, center FROM provider_service_areas
              WHERE provider_id = $1 AND is_active ORDER BY created_at, id LIMIT 1) a
      WHERE pp.user_id = $1`,
    [providerId, changed?.id ?? null, changed?.city ?? null],
  );
}

export async function findBase(providerId) {
  const { rows } = await query(
    `SELECT base_city, verification_status,
            ST_Y(base_location::geometry) AS lat, ST_X(base_location::geometry) AS lng
       FROM provider_profiles WHERE user_id = $1`,
    [providerId],
  );
  return rows[0] ?? null;
}
