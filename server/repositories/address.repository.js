import { query } from '../config/database.js';

const COLUMNS = `id, label, city, area, street, building, floor, apartment, directions,
  formatted_address, place_id,
  ST_Y(location::geometry) AS lat, ST_X(location::geometry) AS lng,
  location_source, is_default, created_at, updated_at`;

export async function listByUser(userId) {
  const { rows } = await query(
    `SELECT ${COLUMNS} FROM addresses WHERE user_id = $1 ORDER BY is_default DESC, created_at DESC`,
    [userId],
  );
  return rows;
}

export async function findOwned(client, userId, addressId) {
  const { rows } = await client.query(`SELECT ${COLUMNS} FROM addresses WHERE id = $1 AND user_id = $2`, [
    addressId,
    userId,
  ]);
  return rows[0] ?? null;
}

export async function countByUser(client, userId) {
  const { rows } = await client.query('SELECT count(*)::int AS n FROM addresses WHERE user_id = $1', [userId]);
  return rows[0].n;
}

export async function clearDefault(client, userId) {
  await client.query('UPDATE addresses SET is_default = FALSE WHERE user_id = $1 AND is_default', [userId]);
}

export async function insert(client, userId, a) {
  const { rows } = await client.query(
    `INSERT INTO addresses (user_id, label, city, area, street, building, floor, apartment, directions,
                            location, location_source, is_default, formatted_address, place_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9,
             ST_SetSRID(ST_MakePoint($10, $11), 4326)::geography, $12, $13, $14, $15)
     RETURNING ${COLUMNS}`,
    [userId, a.label, a.city ?? null, a.area ?? null, a.street ?? null, a.building ?? null, a.floor ?? null,
      a.apartment ?? null, a.directions ?? null, a.lng, a.lat, a.source ?? 'manual', a.isDefault,
      a.formattedAddress ?? null, a.placeId ?? null],
  );
  return rows[0];
}

// Replaces the location and details of an address the user owns (editing a saved address).
export async function update(client, userId, addressId, a) {
  const { rows } = await client.query(
    `UPDATE addresses
        SET label = $3, city = $4, area = $5, street = $6, building = $7, floor = $8, apartment = $9,
            directions = $10, location = ST_SetSRID(ST_MakePoint($11, $12), 4326)::geography,
            location_source = $13, formatted_address = $14, place_id = $15
      WHERE id = $1 AND user_id = $2
      RETURNING ${COLUMNS}`,
    [addressId, userId, a.label, a.city ?? null, a.area ?? null, a.street ?? null, a.building ?? null,
      a.floor ?? null, a.apartment ?? null, a.directions ?? null, a.lng, a.lat, a.source ?? 'manual',
      a.formattedAddress ?? null, a.placeId ?? null],
  );
  return rows[0] ?? null;
}

export async function setDefault(client, userId, addressId) {
  const { rows } = await client.query(
    `UPDATE addresses SET is_default = TRUE WHERE id = $1 AND user_id = $2 RETURNING ${COLUMNS}`,
    [addressId, userId],
  );
  return rows[0] ?? null;
}

export async function remove(client, userId, addressId) {
  const { rows } = await client.query(
    'DELETE FROM addresses WHERE id = $1 AND user_id = $2 RETURNING is_default',
    [addressId, userId],
  );
  return rows[0] ?? null;
}

export async function promoteNewestToDefault(client, userId) {
  await client.query(
    `UPDATE addresses SET is_default = TRUE
      WHERE id = (SELECT id FROM addresses WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1)`,
    [userId],
  );
}
