// Categories, subcategories and real provider counts for the explore pages.
import { query } from '../config/database.js';

// Counts only providers a customer can actually book (verified + active).
const BOOKABLE_PROVIDERS = `
  SELECT ps.subcategory_id, count(DISTINCT ps.provider_id)::int AS n,
         min(ps.base_price) FILTER (WHERE ps.pricing_type <> 'quote') AS min_price
    FROM provider_services ps
    JOIN provider_profiles pp ON pp.user_id = ps.provider_id
    JOIN users u ON u.id = pp.user_id
   WHERE ps.is_active AND u.is_active AND pp.verification_status = 'verified' AND pp.accepts_requests
   GROUP BY ps.subcategory_id`;

export async function listCategoriesWithSubcategories() {
  const { rows } = await query(`
    WITH counts AS (${BOOKABLE_PROVIDERS})
    SELECT c.id, c.slug, c.name, c.description, c.icon, c.sort_order,
           COALESCE(jsonb_agg(jsonb_build_object(
               'id', s.id, 'slug', s.slug, 'name', s.name, 'description', s.description,
               'providerCount', COALESCE(ct.n, 0), 'minPrice', ct.min_price)
             ORDER BY s.sort_order, s.name) FILTER (WHERE s.id IS NOT NULL), '[]') AS subcategories,
           COALESCE(sum(ct.n), 0)::int AS provider_listings
      FROM service_categories c
      LEFT JOIN service_subcategories s ON s.category_id = c.id AND s.is_active
      LEFT JOIN counts ct ON ct.subcategory_id = s.id
     WHERE c.is_active
     GROUP BY c.id
     ORDER BY c.sort_order, c.name`);
  return rows;
}

export async function findSubcategoryBySlug(slug) {
  const { rows } = await query(
    `SELECT s.id, s.slug, s.name, s.description, c.slug AS category_slug, c.name AS category_name
       FROM service_subcategories s JOIN service_categories c ON c.id = s.category_id
      WHERE s.slug = $1 AND s.is_active AND c.is_active`,
    [slug],
  );
  return rows[0] ?? null;
}

export async function findSubcategoryById(id) {
  const { rows } = await query(
    `SELECT s.id, s.slug, s.name, c.slug AS category_slug, c.name AS category_name
       FROM service_subcategories s JOIN service_categories c ON c.id = s.category_id
      WHERE s.id = $1 AND s.is_active AND c.is_active`,
    [id],
  );
  return rows[0] ?? null;
}

// "Popular services": subcategories with the most bookable providers.
export async function listPopularSubcategories(limit = 8) {
  const { rows } = await query(
    `WITH counts AS (${BOOKABLE_PROVIDERS})
     SELECT s.id, s.slug, s.name, s.description, c.slug AS category_slug, c.name AS category_name,
            ct.n AS provider_count, ct.min_price
       FROM counts ct
       JOIN service_subcategories s ON s.id = ct.subcategory_id AND s.is_active
       JOIN service_categories c ON c.id = s.category_id AND c.is_active
      ORDER BY ct.n DESC, s.name
      LIMIT $1`,
    [limit],
  );
  return rows;
}

// "Highly rated services": average of the visible reviews written about each service,
// counting only approved businesses, and only services with at least 3 reviews.
export async function listTopRatedSubcategories(limit = 6) {
  const { rows } = await query(
    `SELECT s.id, s.slug, s.name, s.description, c.slug AS category_slug, c.name AS category_name,
            round(avg(r.rating)::numeric, 2) AS average, count(*)::int AS review_count,
            count(DISTINCT r.provider_id)::int AS business_count
       FROM reviews r
       JOIN provider_profiles pp ON pp.user_id = r.provider_id AND pp.verification_status = 'verified'
       JOIN users pu ON pu.id = pp.user_id AND pu.is_active
       JOIN service_subcategories s ON s.id = r.subcategory_id AND s.is_active
       JOIN service_categories c ON c.id = s.category_id AND c.is_active
      WHERE NOT r.is_hidden
      GROUP BY s.id, c.id
     HAVING count(*) >= 3
      ORDER BY avg(r.rating) DESC, count(*) DESC, s.name
      LIMIT $1`,
    [limit],
  );
  return rows;
}
