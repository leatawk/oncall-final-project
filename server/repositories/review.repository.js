// Reviews written from a business profile (any customer, once per business), and the
// columns every review list shares.
import { query } from '../config/database.js';

// "Verified booking": the reviewer really completed a booking with this business through OnCall.
// Sample reviews are never verified.
export const REVIEW_COLUMNS = `
  r.id, r.rating, r.comment, r.provider_reply, r.created_at, r.updated_at, r.reviewer_id, r.is_hidden,
  r.subcategory_id, ss.name AS service_name,
  u.full_name AS reviewer_full_name, u.is_sample AS reviewer_is_sample,
  (NOT r.is_sample AND (r.booking_id IS NOT NULL OR EXISTS (
     SELECT 1 FROM bookings vb
      WHERE vb.customer_id = r.reviewer_id AND vb.provider_id = r.provider_id AND vb.status = 'completed'))) AS verified`;

export const REVIEW_JOINS = `
  JOIN users u ON u.id = r.reviewer_id
  LEFT JOIN service_subcategories ss ON ss.id = r.subcategory_id`;

// A business customers can review: listed (approved) and active
export async function findReviewableBusiness(providerId) {
  const { rows } = await query(
    `SELECT pp.user_id FROM provider_profiles pp JOIN users u ON u.id = pp.user_id
      WHERE pp.user_id = $1 AND u.is_active AND pp.verification_status = 'verified'`,
    [providerId],
  );
  return rows[0] ?? null;
}

export async function businessOffersService(providerId, subcategoryId) {
  const { rows } = await query(
    `SELECT 1 FROM provider_services WHERE provider_id = $1 AND subcategory_id = $2 AND is_active`,
    [providerId, subcategoryId],
  );
  return rows.length > 0;
}

export async function findMine(reviewerId, providerId) {
  const { rows } = await query(
    `SELECT ${REVIEW_COLUMNS} FROM reviews r ${REVIEW_JOINS}
      WHERE r.reviewer_id = $1 AND r.provider_id = $2 AND NOT r.is_sample`,
    [reviewerId, providerId],
  );
  return rows[0] ?? null;
}

export async function findById(id) {
  const { rows } = await query(`SELECT ${REVIEW_COLUMNS}, r.provider_id FROM reviews r ${REVIEW_JOINS} WHERE r.id = $1`, [id]);
  return rows[0] ?? null;
}

export async function insert(client, { reviewerId, providerId, rating, comment, subcategoryId }) {
  const { rows } = await client.query(
    `INSERT INTO reviews (reviewer_id, provider_id, rating, comment, subcategory_id)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [reviewerId, providerId, rating, comment, subcategoryId ?? null],
  );
  return rows[0].id;
}

// Only the author can change their review
export async function update(id, reviewerId, { rating, comment, subcategoryId }) {
  const { rows } = await query(
    `UPDATE reviews SET rating = $3, comment = $4, subcategory_id = COALESCE($5, subcategory_id), updated_at = now()
      WHERE id = $1 AND reviewer_id = $2 AND NOT is_sample
      RETURNING id, provider_id`,
    [id, reviewerId, rating, comment, subcategoryId ?? null],
  );
  return rows[0] ?? null;
}

export async function remove(id, reviewerId) {
  const { rows } = await query(
    `DELETE FROM reviews WHERE id = $1 AND reviewer_id = $2 AND NOT is_sample RETURNING provider_id`,
    [id, reviewerId],
  );
  return rows[0] ?? null;
}
