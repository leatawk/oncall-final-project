-- =====================================================================
-- OnCall — Seed 001: initial service catalogue
-- Idempotent: safe to run many times (ON CONFLICT DO NOTHING).
-- Admins add further categories through the API, not by editing code.
-- =====================================================================

INSERT INTO service_categories (slug, name, description, icon, sort_order) VALUES
  ('home-services',      'Home Services',                  'Cleaning, repairs and upkeep for your home',        'home',     1),
  ('beauty-care',        'Beauty and Personal Care',       'Hair, makeup and beauty services at home',          'sparkles', 2),
  ('pet-services',       'Pet Services',                   'Grooming, sitting and walking for your pets',       'paw',      3),
  ('personal-assistance','Personal Assistance',            'Errands, shopping and help around the house',       'hand',     4),
  ('tech-electronics',   'Technology and Electronics',     'Computer, phone and electronics repair and setup',  'cpu',      5),
  ('moving-delivery',    'Moving and Delivery Assistance', 'Moving, furniture transport and small deliveries',  'truck',    6),
  ('car-services',       'Car Services',                   'Washing, mobile mechanics and roadside help',       'car',      7)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO service_subcategories (category_id, slug, name, sort_order)
SELECT c.id, s.slug, s.name, s.sort_order
FROM (VALUES
  ('home-services', 'cleaning',              'Cleaning',                 1),
  ('home-services', 'plumbing',              'Plumbing',                 2),
  ('home-services', 'electrical-repairs',    'Electrical repairs',       3),
  ('home-services', 'painting',              'Painting',                 4),
  ('home-services', 'handyman',              'Handyman services',        5),
  ('home-services', 'maintenance',           'Maintenance',              6),

  ('beauty-care', 'hairdressing',            'Hairdressers',             1),
  ('beauty-care', 'makeup',                  'Makeup artists',           2),
  ('beauty-care', 'nails',                   'Nail technicians',         3),
  ('beauty-care', 'personal-beauty',         'Personal beauty services', 4),

  ('pet-services', 'pet-grooming',           'Pet grooming',             1),
  ('pet-services', 'pet-sitting',            'Pet sitting',              2),
  ('pet-services', 'dog-walking',            'Dog walking',              3),
  ('pet-services', 'pet-assistance',         'Pet assistance',           4),

  ('personal-assistance', 'personal-assistant',  'Personal assistants',   1),
  ('personal-assistance', 'errands',             'Errand services',       2),
  ('personal-assistance', 'shopping-assistance', 'Shopping assistance',   3),
  ('personal-assistance', 'household-assistance','Household assistance',  4),

  ('tech-electronics', 'computer-repair',     'Computer repairs',         1),
  ('tech-electronics', 'phone-repair',        'Phone repairs',            2),
  ('tech-electronics', 'electronics-install', 'Electronics installation', 3),
  ('tech-electronics', 'tech-support',        'Technical support',        4),

  ('moving-delivery', 'moving',               'Moving services',          1),
  ('moving-delivery', 'furniture-transport',  'Furniture transportation', 2),
  ('moving-delivery', 'small-delivery',       'Small deliveries',         3),
  ('moving-delivery', 'packing',              'Packing assistance',       4),

  ('car-services', 'car-wash',                'Car washing',              1),
  ('car-services', 'mobile-mechanic',         'Mobile mechanics',         2),
  ('car-services', 'car-maintenance',         'Car maintenance',          3),
  ('car-services', 'roadside-assistance',     'Roadside assistance',      4)
) AS s(category_slug, slug, name, sort_order)
JOIN service_categories c ON c.slug = s.category_slug
ON CONFLICT (category_id, slug) DO NOTHING;
