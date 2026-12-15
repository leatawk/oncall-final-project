-- =====================================================================
-- OnCall — verification: 1 / 5 / 10 km nearby-provider searches
-- Runs against the PROTOTYPE table "locations" you already created.
-- Expected: 1000 m -> 0 providers, 5000 m -> 1, 10000 m -> 1 (~1122 m away)
--
-- If your owner_type values are not exactly 'customer' / 'provider',
-- check them first with:  SELECT DISTINCT owner_type FROM locations;
-- =====================================================================
SELECT r.radius_m,
       count(p.id)                                                 AS providers_found,
       round(min(ST_Distance(c.location, p.location))::numeric, 2) AS nearest_m
FROM (VALUES (1000), (5000), (10000)) AS r(radius_m)
CROSS JOIN locations c
LEFT JOIN locations p
       ON p.owner_type = 'provider'
      AND ST_DWithin(c.location, p.location, r.radius_m)
WHERE c.id = 1
GROUP BY r.radius_m
ORDER BY r.radius_m;
