-- =====================================================================
-- OnCall — Seed 002: catalogue names and descriptions used by the website
-- Idempotent: updates names/descriptions on every run, adds missing rows.
-- =====================================================================

-- Category names and short descriptions shown on the cards
INSERT INTO service_categories (slug, name, description, icon, sort_order) VALUES
  ('home-services',       'Home Services',                'Cleaning, plumbing, electrical work and everyday repairs for your home.',      'home',     1),
  ('beauty-care',         'Beauty & Personal Care',       'Hairdressers, makeup artists and nail technicians who come to you.',          'sparkles', 2),
  ('pet-services',        'Pet Services',                 'Grooming, sitting and daily walks from people who love animals.',             'paw',      3),
  ('personal-assistance', 'Personal Assistance',          'Errands, shopping and help around the house when your day is full.',          'hand',     4),
  ('tech-electronics',    'Technology & Electronics',     'Computer and phone repairs, installations and technical support.',            'cpu',      5),
  ('moving-delivery',     'Moving & Delivery Assistance', 'Moving help, furniture transport, packing and small deliveries.',             'truck',    6),
  ('car-services',        'Car Services',                 'Car washing, mobile mechanics and roadside help wherever you are.',           'car',      7)
ON CONFLICT (slug) DO UPDATE
  SET name = EXCLUDED.name, description = EXCLUDED.description,
      icon = EXCLUDED.icon, sort_order = EXCLUDED.sort_order;

-- Subcategory names (as written in the design spec) and descriptions
INSERT INTO service_subcategories (category_id, slug, name, description, sort_order)
SELECT c.id, s.slug, s.name, s.description, s.sort_order
FROM (VALUES
  ('home-services', 'cleaning',           'House Cleaning',      'Regular cleaning of rooms, kitchens and bathrooms.',                        1),
  ('home-services', 'deep-cleaning',      'Deep Cleaning',       'Top-to-bottom cleaning before moving in, after works or once a season.',    2),
  ('home-services', 'plumbing',           'Plumbing',            'Leaks, blocked drains, water heaters and new fittings.',                    3),
  ('home-services', 'electrical-repairs', 'Electrical Repairs',  'Sockets, lighting, breakers and generator or inverter connections.',         4),
  ('home-services', 'painting',           'Painting',            'Interior and exterior painting, touch-ups and wall preparation.',           5),
  ('home-services', 'handyman',           'Handyman',            'Furniture assembly, shelves, curtains and small fixes.',                    6),
  ('home-services', 'maintenance',        'Maintenance',         'Routine upkeep visits for apartments, buildings and offices.',              7),

  ('beauty-care', 'hairdressing',    'Hairdresser',              'Cuts, blow-dries, colouring and styling at home.',                          1),
  ('beauty-care', 'makeup',          'Makeup Artist',            'Makeup for weddings, events, photo shoots and everyday looks.',             2),
  ('beauty-care', 'nails',           'Nail Technician',          'Manicures, pedicures, gel and nail art.',                                   3),
  ('beauty-care', 'personal-beauty', 'Personal Beauty Services', 'Skincare, waxing and other personal beauty treatments.',                    4),

  ('pet-services', 'pet-grooming',   'Pet Grooming',             'Bathing, trimming and nail care for dogs and cats.',                        1),
  ('pet-services', 'pet-sitting',    'Pet Sitting',              'Care for your pets at home while you are away.',                            2),
  ('pet-services', 'dog-walking',    'Dog Walking',              'Daily or occasional walks around your neighbourhood.',                      3),
  ('pet-services', 'pet-assistance', 'Pet Assistance',           'Trips to the vet, pet transport and other pet errands.',                    4),

  ('personal-assistance', 'errands',              'Errands',              'Bills, pick-ups, paperwork queues and other errands.',             1),
  ('personal-assistance', 'shopping-assistance',  'Shopping Assistance',  'Grocery runs and shopping from your list.',                         2),
  ('personal-assistance', 'personal-assistant',   'Personal Assistant',   'Help organising appointments, schedules and daily tasks.',         3),
  ('personal-assistance', 'household-assistance', 'Household Assistance', 'Help with laundry, ironing, cooking and household routines.',      4),

  ('tech-electronics', 'computer-repair',     'Computer Repair',          'Laptop and desktop diagnosis, repair and upgrades.',               1),
  ('tech-electronics', 'phone-repair',        'Phone Repair',             'Screens, batteries, charging ports and software issues.',          2),
  ('tech-electronics', 'electronics-install', 'Electronics Installation', 'TV mounting, routers, cameras and smart-home devices.',             3),
  ('tech-electronics', 'tech-support',        'Technical Support',        'Help with Wi-Fi, printers, accounts and software set-up.',         4),

  ('moving-delivery', 'moving',              'Moving Assistance',        'Help moving homes or offices, with or without a vehicle.',          1),
  ('moving-delivery', 'furniture-transport', 'Furniture Transportation', 'Moving single items or full loads between addresses.',              2),
  ('moving-delivery', 'small-delivery',      'Small Deliveries',         'Same-day delivery of parcels, documents and small items.',          3),
  ('moving-delivery', 'packing',             'Packing Assistance',       'Packing, labelling and unpacking with the right materials.',        4),

  ('car-services', 'car-wash',            'Car Washing',          'Exterior and interior washing at your home or office.',                    1),
  ('car-services', 'mobile-mechanic',     'Mobile Mechanic',      'Diagnosis and repairs done where your car is parked.',                     2),
  ('car-services', 'car-maintenance',     'Car Maintenance',      'Oil changes, filters, batteries and routine servicing.',                   3),
  ('car-services', 'roadside-assistance', 'Roadside Assistance',  'Flat tyres, jump-starts and help when your car stops.',                    4)
) AS s(category_slug, slug, name, description, sort_order)
JOIN service_categories c ON c.slug = s.category_slug
ON CONFLICT (category_id, slug) DO UPDATE
  SET name = EXCLUDED.name, description = EXCLUDED.description, sort_order = EXCLUDED.sort_order;
