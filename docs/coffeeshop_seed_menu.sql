-- =====================================================================
--  coffeeshop : menu seed data (from the Eats Teatique Cafe menu)
--  Run AFTER coffeeshop_schema.sql
--  Prices are in PHP.
-- =====================================================================

SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;
USE coffeeshop;

-- ---------------------------------------------------------------------
--  Categories
-- ---------------------------------------------------------------------
INSERT INTO categories (name, slug, product_type, description, display_order) VALUES
  ('Fruit Soda',           'fruit-soda',      'drink', 'Fruit soda in S / M / L',                         1),
  ('Fruit Tea',            'fruit-tea',       'drink', 'Fruit tea in S / M / L',                          2),
  ('Milk Tea',             'milk-tea',        'drink', 'Milk tea in S / M / L',                           3),
  ('Frappes',              'frappes',         'drink', 'Blended frappes in M / L',                        4),
  ('Shakes',               'shakes',          'drink', 'Shakes in S / M',                                 5),
  ('Milk Series',          'milk-series',     'drink', 'Hot 12 oz / Iced 16 oz. Add 20 for upsize.',      6),
  ('Coffee Based',         'coffee-based',    'drink', 'Hot 12 oz / Iced 16 oz. Upsize +20, extra shot +30.', 7),
  ('Rice Meal',            'rice-meal',       'food',  'Served with rice',                                8),
  ('Good for 2 / Sharing', 'good-for-2',      'food',  'Sharing platters',                                9),
  ('Snacks',               'snacks',          'food',  NULL,                                             10),
  ('Burger and Sandwich',  'burger-sandwich', 'food',  NULL,                                             11);

-- ---------------------------------------------------------------------
--  Sizes
-- ---------------------------------------------------------------------
INSERT INTO sizes (code, name, volume_oz, sort_order) VALUES
  ('S',      'Small',   NULL, 1),
  ('M',      'Medium',  NULL, 2),
  ('L',      'Large',   NULL, 3),
  ('HOT12',  '12 oz',   12.0, 4),
  ('ICED16', '16 oz',   16.0, 5),
  ('REG',    'Regular', NULL, 6);

-- ---------------------------------------------------------------------
--  Add-ons and which categories can use them
-- ---------------------------------------------------------------------
INSERT INTO addons (name, price) VALUES
  ('Upsize',     20.00),
  ('Extra Shot', 30.00);

INSERT INTO category_addons (category_id, addon_id)
SELECT c.id, a.id
FROM categories c
JOIN addons a
WHERE (a.name = 'Upsize'     AND c.slug IN ('milk-series', 'coffee-based'))
   OR (a.name = 'Extra Shot' AND c.slug = 'coffee-based');

-- ---------------------------------------------------------------------
--  Discounts (PH law: 20% for PWD and Senior Citizens, ID required)
-- ---------------------------------------------------------------------
INSERT INTO discounts (name, type, value, requires_id) VALUES
  ('PWD',            'percent', 20.00, 1),
  ('Senior Citizen', 'percent', 20.00, 1);

-- =====================================================================
--  PART 1: items priced by size (S / M / L)
--  Fruit Soda, Fruit Tea, Milk Tea, Frappes, Shakes
-- =====================================================================

-- Fruit Soda + Fruit Tea share the same 8 flavors
INSERT INTO products (category_id, name)
SELECT c.id, CONCAT(f.flavor, ' ', t.suffix)
FROM (
  SELECT 'Green Apple' AS flavor UNION ALL SELECT 'Strawberry'   UNION ALL
  SELECT 'Passion Fruit'         UNION ALL SELECT 'Mixed Berries' UNION ALL
  SELECT 'Lemon'                 UNION ALL SELECT 'Mango'         UNION ALL
  SELECT 'Lychee'                UNION ALL SELECT 'Blueberry'
) f
CROSS JOIN (
  SELECT 'fruit-soda' AS slug, 'Fruit Soda' AS suffix
  UNION ALL SELECT 'fruit-tea', 'Fruit Tea'
) t
JOIN categories c ON c.slug = t.slug;

INSERT INTO products (category_id, name)
SELECT c.id, CONCAT(f.flavor, ' Milk Tea')
FROM (
  SELECT 'Black Forest' AS flavor UNION ALL SELECT 'Matcha'         UNION ALL
  SELECT 'Avocado'               UNION ALL SELECT 'Wintermelon'     UNION ALL
  SELECT 'Taro'                  UNION ALL SELECT 'Java Chip'       UNION ALL
  SELECT 'Dark Chocolate'        UNION ALL SELECT 'Okinawa'         UNION ALL
  SELECT 'Hazelnut'              UNION ALL SELECT 'Cookies N'' Cream' UNION ALL
  SELECT 'Chocolate'             UNION ALL SELECT 'Mango Cheesecake' UNION ALL
  SELECT 'Red Velvet'            UNION ALL SELECT 'Cheesecake'
) f
JOIN categories c ON c.slug = 'milk-tea';

INSERT INTO products (category_id, name)
SELECT c.id, CONCAT(f.flavor, ' Frappe')
FROM (
  SELECT 'Dreamy Chocolate' AS flavor UNION ALL SELECT 'Java Chip' UNION ALL
  SELECT 'Hazelnut'                   UNION ALL SELECT 'Matcha'    UNION ALL
  SELECT 'Caramel Macchiato'          UNION ALL SELECT 'Strawberry Cream'
) f
JOIN categories c ON c.slug = 'frappes';

INSERT INTO products (category_id, name)
SELECT c.id, CONCAT(f.flavor, ' Shake')
FROM (
  SELECT 'Chocolate' AS flavor UNION ALL SELECT 'Hazelnut'  UNION ALL
  SELECT 'Cookies N'' Cream'   UNION ALL SELECT 'Matcha'    UNION ALL
  SELECT 'Java Chip'           UNION ALL SELECT 'Strawberry'
) f
JOIN categories c ON c.slug = 'shakes';

-- One price per (category, size) applies to every product in that category
INSERT INTO product_variants (product_id, size_id, temperature, price)
SELECT p.id, s.id, 'none', pr.price
FROM (
  SELECT 'fruit-soda' AS slug, 'S' AS code,  49 AS price UNION ALL
  SELECT 'fruit-soda',  'M',  59 UNION ALL SELECT 'fruit-soda', 'L',  69 UNION ALL
  SELECT 'fruit-tea',   'S',  49 UNION ALL SELECT 'fruit-tea',  'M',  59 UNION ALL
  SELECT 'fruit-tea',   'L',  69 UNION ALL
  SELECT 'milk-tea',    'S',  59 UNION ALL SELECT 'milk-tea',   'M',  69 UNION ALL
  SELECT 'milk-tea',    'L',  79 UNION ALL
  SELECT 'frappes',     'M', 139 UNION ALL SELECT 'frappes',    'L', 159 UNION ALL
  SELECT 'shakes',      'S',  79 UNION ALL SELECT 'shakes',     'M',  99
) pr
JOIN categories c ON c.slug = pr.slug
JOIN products   p ON p.category_id = c.id
JOIN sizes      s ON s.code = pr.code;

-- =====================================================================
--  PART 2: items with their own price
--  Milk Series + Coffee Based (hot / iced), and all food
-- =====================================================================
CREATE TEMPORARY TABLE tmp_items (
  cat_slug     VARCHAR(80)  NOT NULL,
  name         VARCHAR(120) NOT NULL,
  temperature  ENUM('none','hot','iced') NOT NULL,
  price        DECIMAL(10,2) NOT NULL
);

INSERT INTO tmp_items (cat_slug, name, temperature, price) VALUES
  -- Milk Series (hot = 12 oz, iced = 16 oz)
  ('milk-series', 'Oreo Latte',        'iced', 89),
  ('milk-series', 'Ube Milk',          'iced', 89),
  ('milk-series', 'Matcha Latte',      'hot',  89),
  ('milk-series', 'Matcha Latte',      'iced', 89),
  ('milk-series', 'Matcha Oreo',       'iced', 89),
  ('milk-series', 'Strawberry Milk',   'hot',  89),
  ('milk-series', 'Strawberry Milk',   'iced', 89),
  ('milk-series', 'Strawberry Oreo',   'hot',  89),
  ('milk-series', 'Strawberry Oreo',   'iced', 89),
  ('milk-series', 'Strawberry Matcha', 'iced', 89),
  ('milk-series', 'Strawberry Choco',  'iced', 89),
  ('milk-series', 'Chocolate Milk',    'hot',  89),
  ('milk-series', 'Chocolate Milk',    'iced', 89),
  ('milk-series', 'Chocolate Oreo',    'iced', 89),

  -- Coffee Based
  ('coffee-based', 'Americano',         'hot',  69),
  ('coffee-based', 'Americano',         'iced', 69),
  ('coffee-based', 'Cafe Latte',        'hot',  89),
  ('coffee-based', 'Cafe Latte',        'iced', 79),
  ('coffee-based', 'Cappuccino',        'hot',  89),
  ('coffee-based', 'Cappuccino',        'iced', 89),
  ('coffee-based', 'Mocha',             'hot',  89),
  ('coffee-based', 'Mocha',             'iced', 89),
  ('coffee-based', 'Ube Latte',         'iced', 89),
  ('coffee-based', 'Salted Caramel',    'hot',  99),
  ('coffee-based', 'Salted Caramel',    'iced', 99),
  ('coffee-based', 'Spanish Latte',     'hot',  99),
  ('coffee-based', 'Spanish Latte',     'iced', 99),
  ('coffee-based', 'White Chocolate',   'hot',  99),
  ('coffee-based', 'White Chocolate',   'iced', 99),
  ('coffee-based', 'Dirty Matcha',      'iced', 99),
  ('coffee-based', 'Caramel Macchiato', 'hot',  99),
  ('coffee-based', 'Caramel Macchiato', 'iced', 99),

  -- Rice Meal
  ('rice-meal', 'Siomai Rice',        'none',  59),
  ('rice-meal', 'Hotdog Rice (2pcs)', 'none',  89),
  ('rice-meal', 'Tocino Rice',        'none',  89),
  ('rice-meal', 'Spam Rice',          'none',  89),
  ('rice-meal', 'Chicken Fillet Rice','none',  89),
  ('rice-meal', 'Sisig Rice',         'none',  99),
  ('rice-meal', 'Hungarian Rice',     'none',  99),
  ('rice-meal', 'Beef Tapa Rice',     'none',  99),
  ('rice-meal', 'Pork Chop Rice',     'none',  99),

  -- Good for 2 / Sharing
  ('good-for-2', 'Streetfoods',              'none',  99),
  ('good-for-2', 'Cheesy Fries w/ Ham',      'none', 130),
  ('good-for-2', 'Cheesy Fries w/ Chickpop', 'none', 150),
  ('good-for-2', 'Barkada Nachos',           'none', 150),
  ('good-for-2', 'Club House w/ Fries',      'none', 180),
  ('good-for-2', 'Beef Nachos',              'none', 180),

  -- Snacks
  ('snacks', 'Siomai (5pcs)',   'none', 30),
  ('snacks', 'Fries',           'none', 35),
  ('snacks', 'Mix Streetfoods', 'none', 35),
  ('snacks', 'Chicken Poppers', 'none', 89),
  ('snacks', 'Veggie Nachos',   'none', 89),

  -- Burger and Sandwich
  ('burger-sandwich', 'Burger w/ Cheese',     'none', 59),
  ('burger-sandwich', 'Burger w/ Egg',        'none', 59),
  ('burger-sandwich', 'Burger w/ Bacon',      'none', 69),
  ('burger-sandwich', 'Burger w/ Everything', 'none', 79),
  ('burger-sandwich', 'Ham N'' Cheese',       'none', 59),
  ('burger-sandwich', 'Egg N'' Cheese',       'none', 59),
  ('burger-sandwich', 'Bacon N'' Cheese',     'none', 69);

INSERT INTO products (category_id, name)
SELECT DISTINCT c.id, t.name
FROM tmp_items t
JOIN categories c ON c.slug = t.cat_slug;

-- hot -> 12 oz, iced -> 16 oz, food -> Regular
INSERT INTO product_variants (product_id, size_id, temperature, price)
SELECT p.id, s.id, t.temperature, t.price
FROM tmp_items t
JOIN categories c ON c.slug = t.cat_slug
JOIN products   p ON p.category_id = c.id AND p.name = t.name
JOIN sizes      s ON s.code = CASE t.temperature
                                WHEN 'hot'  THEN 'HOT12'
                                WHEN 'iced' THEN 'ICED16'
                                ELSE 'REG'
                              END;

DROP TEMPORARY TABLE tmp_items;

-- ---------------------------------------------------------------------
--  Quick check
-- ---------------------------------------------------------------------
SELECT c.name AS category, COUNT(DISTINCT p.id) AS products, COUNT(v.id) AS variants
FROM categories c
LEFT JOIN products p         ON p.category_id = c.id
LEFT JOIN product_variants v ON v.product_id  = p.id
GROUP BY c.id, c.name
ORDER BY c.display_order;
