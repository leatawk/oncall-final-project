// A provider's own business listing: details, services, opening hours, logo.
// Always scoped to the logged-in provider's id, so nobody can change another business.
import { query } from '../config/database.js';

export async function findOwn(providerId) {
  const { rows } = await query(
    `SELECT pp.*, u.full_name, u.email, u.is_sample,
            c.slug AS category_slug, c.name AS category_name,
            (pp.logo IS NOT NULL) AS has_logo,
            (SELECT COALESCE(jsonb_agg(jsonb_build_object(
                      'subcategory_id', ps.subcategory_id, 'slug', ss.slug, 'name', ss.name,
                      'category_id', ss.category_id, 'pricing_type', ps.pricing_type,
                      'base_price', ps.base_price, 'currency', ps.currency, 'description', ps.description)
                    ORDER BY ss.sort_order, ss.name), '[]')
               FROM provider_services ps JOIN service_subcategories ss ON ss.id = ps.subcategory_id
              WHERE ps.provider_id = pp.user_id AND ps.is_active) AS services,
            (SELECT COALESCE(jsonb_agg(jsonb_build_object('weekday', pa.weekday,
                      'start', to_char(pa.start_time, 'HH24:MI'), 'end', to_char(pa.end_time, 'HH24:MI'))
                    ORDER BY pa.weekday, pa.start_time), '[]')
               FROM provider_availability pa WHERE pa.provider_id = pp.user_id) AS hours,
            (SELECT count(*)::int FROM provider_service_areas a WHERE a.provider_id = pp.user_id AND a.is_active) AS area_count
       FROM provider_profiles pp
       JOIN users u ON u.id = pp.user_id
       LEFT JOIN service_categories c ON c.id = pp.category_id
      WHERE pp.user_id = $1`,
    [providerId],
  );
  return rows[0] ?? null;
}

export async function findCategory(client, categoryId) {
  const { rows } = await client.query('SELECT id, name FROM service_categories WHERE id = $1 AND is_active', [categoryId]);
  return rows[0] ?? null;
}

// Subcategory ids from this list that really belong to the category
export async function subcategoriesInCategory(client, categoryId, ids) {
  const { rows } = await client.query(
    'SELECT id FROM service_subcategories WHERE category_id = $1 AND is_active AND id = ANY($2::bigint[])',
    [categoryId, ids],
  );
  return rows.map((r) => r.id);
}

export async function updateDetails(client, providerId, d) {
  await client.query(
    `UPDATE provider_profiles
        SET display_name = $2, provider_type = $3, category_id = $4, bio = $5, years_experience = $6,
            business_phone = $7, whatsapp = $8, contact_email = $9, website = $10,
            base_city = COALESCE($11, base_city), accepts_requests = COALESCE($12, accepts_requests)
      WHERE user_id = $1`,
    [providerId, d.displayName, d.providerType, d.categoryId, d.bio ?? null, d.yearsExperience ?? null,
      d.businessPhone, d.whatsapp ?? null, d.contactEmail ?? null, d.website ?? null, d.city ?? null,
      d.acceptsRequests ?? null],
  );
}

// Services that do not belong to the business's category are removed when the category changes
export async function removeServicesOutsideCategory(client, providerId, categoryId) {
  const { rowCount } = await client.query(
    `DELETE FROM provider_services ps USING service_subcategories ss
      WHERE ps.provider_id = $1 AND ss.id = ps.subcategory_id AND ss.category_id <> $2`,
    [providerId, categoryId],
  );
  return rowCount;
}

export async function replaceServices(client, providerId, services) {
  await client.query(
    'DELETE FROM provider_services WHERE provider_id = $1 AND NOT (subcategory_id = ANY($2::bigint[]))',
    [providerId, services.map((s) => s.subcategoryId)],
  );
  for (const s of services) {
    await client.query(
      `INSERT INTO provider_services (provider_id, subcategory_id, pricing_type, base_price, description, is_active)
       VALUES ($1, $2, $3, $4, $5, TRUE)
       ON CONFLICT (provider_id, subcategory_id)
       DO UPDATE SET pricing_type = EXCLUDED.pricing_type, base_price = EXCLUDED.base_price,
                     description = EXCLUDED.description, is_active = TRUE`,
      [providerId, s.subcategoryId, s.pricingType, s.basePrice, s.description],
    );
  }
}

export async function replaceHours(client, providerId, hours) {
  await client.query('DELETE FROM provider_availability WHERE provider_id = $1', [providerId]);
  for (const h of hours) {
    await client.query(
      'INSERT INTO provider_availability (provider_id, weekday, start_time, end_time) VALUES ($1, $2, $3, $4)',
      [providerId, h.weekday, h.start, h.end],
    );
  }
}

export async function setLogo(providerId, logo) {
  await query(
    `UPDATE provider_profiles SET logo = $2, logo_mime = $3, logo_updated_at = CASE WHEN $2::bytea IS NULL THEN NULL ELSE now() END
      WHERE user_id = $1`,
    [providerId, logo?.bytes ?? null, logo?.mime ?? null],
  );
}

export async function findLogo(providerId) {
  const { rows } = await query(
    `SELECT pp.logo, pp.logo_mime, pp.logo_updated_at, pp.verification_status
       FROM provider_profiles pp WHERE pp.user_id = $1 AND pp.logo IS NOT NULL`,
    [providerId],
  );
  return rows[0] ?? null;
}

export async function setAutoReply(providerId, enabled, message) {
  await query('UPDATE provider_profiles SET auto_reply_enabled = $2, auto_reply_message = $3 WHERE user_id = $1',
    [providerId, enabled, message]);
}
