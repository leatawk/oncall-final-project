-- =====================================================================
-- OnCall — sample providers: the category each business belongs to
-- (runs after the sample files; same rule as migration 004: the category of
-- the business's first service)
-- =====================================================================
UPDATE provider_profiles pp
   SET category_id = first_service.category_id
  FROM (SELECT DISTINCT ON (ps.provider_id) ps.provider_id, ss.category_id
          FROM provider_services ps
          JOIN service_subcategories ss ON ss.id = ps.subcategory_id
         ORDER BY ps.provider_id, ps.id) first_service, users u
 WHERE first_service.provider_id = pp.user_id
   AND u.id = pp.user_id AND u.is_sample
   AND pp.category_id IS NULL;
