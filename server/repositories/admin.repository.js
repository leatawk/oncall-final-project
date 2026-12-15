// Administrator views: businesses by verification status, and reviews to moderate.
import { query } from '../config/database.js';

export async function listProviders({ status, q }) {
  const params = [];
  const where = ['NOT u.is_sample'];
  if (status && status !== 'all') {
    params.push(status);
    where.push(`pp.verification_status = $${params.length}`);
  }
  if (q) {
    params.push(`%${q.replace(/[\\%_]/g, (ch) => `\\${ch}`)}%`);
    where.push(`(pp.display_name ILIKE $${params.length} OR u.full_name ILIKE $${params.length} OR u.email ILIKE $${params.length})`);
  }
  const { rows } = await query(
    `SELECT pp.user_id, pp.display_name, pp.provider_type, pp.verification_status, pp.status_reason, pp.created_at,
            pp.verified_at, pp.base_city, pp.business_phone, pp.bio, pp.logo_updated_at, pp.rating_avg, pp.rating_count,
            u.full_name, u.email, c.name AS category_name,
            (SELECT string_agg(ss.name, ', ' ORDER BY ss.name) FROM provider_services ps
               JOIN service_subcategories ss ON ss.id = ps.subcategory_id
              WHERE ps.provider_id = pp.user_id AND ps.is_active) AS services,
            (SELECT count(*)::int FROM provider_service_areas a WHERE a.provider_id = pp.user_id AND a.is_active) AS area_count,
            (SELECT count(*)::int FROM provider_availability pa WHERE pa.provider_id = pp.user_id) AS hour_count
       FROM provider_profiles pp
       JOIN users u ON u.id = pp.user_id
       LEFT JOIN service_categories c ON c.id = pp.category_id
      WHERE ${where.join(' AND ')}
      ORDER BY (pp.verification_status = 'pending') DESC, pp.created_at DESC
      LIMIT 200`,
    params,
  );
  return rows;
}

export async function counts() {
  const { rows } = await query(
    `SELECT pp.verification_status AS status, count(*)::int AS n
       FROM provider_profiles pp JOIN users u ON u.id = pp.user_id
      WHERE NOT u.is_sample GROUP BY 1`,
  );
  return Object.fromEntries(rows.map((r) => [r.status, r.n]));
}

export async function setProviderStatus(client, providerId, adminId, status, reason) {
  const { rows } = await client.query(
    `UPDATE provider_profiles
        SET verification_status = $2,
            status_reason = $4,
            verified_at = CASE WHEN $2 = 'verified' THEN now() ELSE verified_at END,
            verified_by = CASE WHEN $2 = 'verified' THEN $3 ELSE verified_by END
      WHERE user_id = $1
      RETURNING user_id, display_name, verification_status`,
    [providerId, status, adminId, reason ?? null],
  );
  return rows[0] ?? null;
}

export async function listReviews({ hidden, page }) {
  const params = [];
  const where = [];
  if (hidden !== undefined) {
    params.push(hidden);
    where.push(`r.is_hidden = $${params.length}`);
  }
  params.push(30, ((page ?? 1) - 1) * 30);
  const { rows } = await query(
    `SELECT r.id, r.rating, r.comment, r.created_at, r.is_hidden, r.hidden_reason, r.hidden_at,
            r.provider_id, pp.display_name, u.full_name AS reviewer_name, u.is_sample AS reviewer_is_sample,
            count(*) OVER () AS total
       FROM reviews r
       JOIN provider_profiles pp ON pp.user_id = r.provider_id
       JOIN users u ON u.id = r.reviewer_id
      ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
      ORDER BY r.created_at DESC, r.id DESC
      LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  );
  return rows;
}

// Hiding or showing a review; the database trigger recalculates the business's rating
export async function setReviewHidden(reviewId, adminId, hidden, reason) {
  const { rows } = await query(
    `UPDATE reviews
        SET is_hidden = $2, hidden_reason = CASE WHEN $2 THEN $4 END,
            hidden_by = CASE WHEN $2 THEN $3::bigint END, hidden_at = CASE WHEN $2 THEN now() END
      WHERE id = $1
      RETURNING id, provider_id, is_hidden`,
    [reviewId, hidden, adminId, reason ?? null],
  );
  return rows[0] ?? null;
}
