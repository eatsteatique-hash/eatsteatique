-- =====================================================================
--  coffeeshop : schema (v2)
--  Run this first, then coffeeshop_seed_menu.sql
--  Works on MySQL 5.7+ / 8.x and MariaDB 10.3+
--
--  Built for a Laravel + React stack:
--    * ids are BIGINT UNSIGNED (same as Laravel's $table->id())
--    * `users` has a `password` column (Laravel auth default)
--
--  Who logs in: ONLY admins (the `users` table). Customers have no account;
--  they just open the site and order as guests (name + phone saved on the order).
--
--  Main feature: after checkout the customer gets a QR code. The admin
--  scans it, sees the order, and validates it (one time only).
-- =====================================================================

CREATE DATABASE IF NOT EXISTS coffeeshop
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE coffeeshop;

-- Make sure tables created below use utf8mb4 even if the database already existed
ALTER DATABASE coffeeshop CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 0;
DROP VIEW  IF EXISTS v_menu;
DROP TABLE IF EXISTS stock_movements;        -- removed in v2 (inventory)
DROP TABLE IF EXISTS variant_ingredients;    -- removed in v2 (inventory)
DROP TABLE IF EXISTS ingredients;            -- removed in v2 (inventory)
DROP TABLE IF EXISTS customers;              -- removed in v2 (customers order as guests)
DROP TABLE IF EXISTS order_scans;
DROP TABLE IF EXISTS payments;
DROP TABLE IF EXISTS order_item_addons;
DROP TABLE IF EXISTS order_items;
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS discounts;
DROP TABLE IF EXISTS announcements;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS category_addons;
DROP TABLE IF EXISTS addons;
DROP TABLE IF EXISTS product_variants;
DROP TABLE IF EXISTS products;
DROP TABLE IF EXISTS sizes;
DROP TABLE IF EXISTS categories;
SET FOREIGN_KEY_CHECKS = 1;

-- =====================================================================
--  MENU
-- =====================================================================

-- Menu sections: Fruit Soda, Milk Tea, Frappes, Coffee Based, Rice Meal ...
CREATE TABLE categories (
  id             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name           VARCHAR(80)  NOT NULL,
  slug           VARCHAR(80)  NOT NULL,
  product_type   ENUM('drink','food') NOT NULL DEFAULT 'drink',
  description    VARCHAR(255) NULL,
  display_order  SMALLINT     NOT NULL DEFAULT 0,
  is_active      TINYINT(1)   NOT NULL DEFAULT 1,
  created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_categories_name (name),
  UNIQUE KEY uq_categories_slug (slug)
) ENGINE=InnoDB;

-- Serving sizes: S / M / L, Hot 12oz, Iced 16oz, Regular (food)
CREATE TABLE sizes (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code        VARCHAR(10)  NOT NULL,
  name        VARCHAR(40)  NOT NULL,
  volume_oz   DECIMAL(5,1) NULL,
  sort_order  SMALLINT     NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_sizes_code (code)
) ENGINE=InnoDB;

-- One row per menu item, e.g. "Taro Milk Tea", "Beef Tapa Rice"
CREATE TABLE products (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  category_id   BIGINT UNSIGNED NOT NULL,
  name          VARCHAR(120) NOT NULL,
  description   TEXT         NULL,
  image_url     VARCHAR(255) NULL,
  is_available  TINYINT(1)   NOT NULL DEFAULT 1,   -- toggle when sold out
  is_featured   TINYINT(1)   NOT NULL DEFAULT 0,   -- best seller / promo
  sort_order    SMALLINT     NOT NULL DEFAULT 0,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_products_category_name (category_id, name),
  KEY idx_products_available (is_available),
  CONSTRAINT fk_products_category
    FOREIGN KEY (category_id) REFERENCES categories (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- The sellable thing: product + size + hot/iced = one price.
-- e.g. Taro Milk Tea / Large      = 79
--      Matcha Latte  / Hot 12oz   = 89
--      Matcha Latte  / Iced 16oz  = 89
CREATE TABLE product_variants (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  product_id    BIGINT UNSIGNED NOT NULL,
  size_id       BIGINT UNSIGNED NOT NULL,
  temperature   ENUM('none','hot','iced') NOT NULL DEFAULT 'none',
  price         DECIMAL(10,2) NOT NULL,
  sku           VARCHAR(40)   NULL,
  is_available  TINYINT(1)    NOT NULL DEFAULT 1,
  created_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_variant (product_id, size_id, temperature),
  UNIQUE KEY uq_variant_sku (sku),
  CONSTRAINT fk_variants_product
    FOREIGN KEY (product_id) REFERENCES products (id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_variants_size
    FOREIGN KEY (size_id) REFERENCES sizes (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- Paid extras: "Upsize +20", "Extra Shot +30"
CREATE TABLE addons (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name          VARCHAR(80)   NOT NULL,
  price         DECIMAL(10,2) NOT NULL,
  is_active     TINYINT(1)    NOT NULL DEFAULT 1,
  PRIMARY KEY (id),
  UNIQUE KEY uq_addons_name (name)
) ENGINE=InnoDB;

-- Which categories can use which add-ons (many-to-many)
CREATE TABLE category_addons (
  category_id  BIGINT UNSIGNED NOT NULL,
  addon_id     BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (category_id, addon_id),
  CONSTRAINT fk_ca_category
    FOREIGN KEY (category_id) REFERENCES categories (id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_ca_addon
    FOREIGN KEY (addon_id) REFERENCES addons (id)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB;

-- =====================================================================
--  USERS  = admins only. Every row here can log in to the admin site,
--  scan and validate QR codes, and manage the menu and announcements.
--  (One role, so there is no role column. Set is_active = 0 to lock someone out.)
-- =====================================================================
CREATE TABLE users (
  id                 BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name               VARCHAR(120) NOT NULL,
  email              VARCHAR(120) NOT NULL,
  password           VARCHAR(255) NOT NULL,            -- Laravel hashes this (bcrypt)
  is_active          TINYINT(1)   NOT NULL DEFAULT 1,
  email_verified_at  DATETIME     NULL,
  remember_token     VARCHAR(100) NULL,
  created_at         DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at         DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB;

-- =====================================================================
--  ANNOUNCEMENTS  (shown in the frontend; managed by admin)
--  Visible when: is_published = 1
--                AND (published_at IS NULL OR published_at <= NOW())
--                AND (expires_at   IS NULL OR expires_at   >  NOW())
-- =====================================================================
CREATE TABLE announcements (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  title         VARCHAR(150) NOT NULL,
  body          TEXT         NOT NULL,
  type          ENUM('news','promo','menu_update','closure') NOT NULL DEFAULT 'news',
  image_url     VARCHAR(255) NULL,
  is_pinned     TINYINT(1)   NOT NULL DEFAULT 0,       -- pinned ones show first
  is_published  TINYINT(1)   NOT NULL DEFAULT 0,       -- 0 = draft
  published_at  DATETIME     NULL,                     -- schedule for later
  expires_at    DATETIME     NULL,                     -- auto-hide after this
  created_by    BIGINT UNSIGNED NULL,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_ann_visible (is_published, published_at, expires_at),
  KEY idx_ann_pinned (is_pinned),
  CONSTRAINT fk_ann_user
    FOREIGN KEY (created_by) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB;

-- =====================================================================
--  ORDERS + QR VALIDATION
-- =====================================================================

-- PWD / Senior Citizen 20%, promos, etc.
CREATE TABLE discounts (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name        VARCHAR(80)   NOT NULL,
  type        ENUM('percent','fixed') NOT NULL DEFAULT 'percent',
  value       DECIMAL(10,2) NOT NULL,
  requires_id TINYINT(1)    NOT NULL DEFAULT 0,
  is_active   TINYINT(1)    NOT NULL DEFAULT 1,
  valid_from  DATE          NULL,
  valid_until DATE          NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_discounts_name (name)
) ENGINE=InnoDB;

-- Order life cycle:
--   pending    -> customer checked out, QR generated, waiting to be scanned
--   validated  -> admin scanned the QR and confirmed the order
--   preparing / ready / completed -> kitchen and pickup progress
--   cancelled / expired -> never validated or called off
CREATE TABLE orders (
  id               BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_number     VARCHAR(20)   NOT NULL,            -- readable order reference, e.g. 20261019-0001
  pickup_code      CHAR(6)       NOT NULL,            -- six-digit code shown below the QR; not a public lookup token
  customer_name    VARCHAR(100)  NOT NULL,            -- guest checkout: no account needed
  customer_phone   VARCHAR(20)   NULL,
  order_type      ENUM('dine_in','takeout') NOT NULL DEFAULT 'dine_in',
  status           ENUM('pending','validated','preparing','ready','completed','cancelled','expired')
                   NOT NULL DEFAULT 'pending',
  discount_id      BIGINT UNSIGNED NULL,
  subtotal         DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  discount_amount  DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  total            DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  notes            VARCHAR(255)  NULL,

  -- QR code: encode ONLY this random token inside the QR image
  qr_token         VARCHAR(64)   NOT NULL,
  qr_expires_at    DATETIME      NULL,                -- e.g. created_at + 2 hours
  validated_at     DATETIME      NULL,                -- NULL = not validated yet
  validated_by     BIGINT UNSIGNED NULL,              -- admin who scanned it

  created_at       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_orders_number (order_number),
  UNIQUE KEY uq_orders_pickup_code (pickup_code),
  UNIQUE KEY uq_orders_qr_token (qr_token),
  KEY idx_orders_status (status),
  KEY idx_orders_created (created_at),
  CONSTRAINT fk_orders_validator
    FOREIGN KEY (validated_by) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT fk_orders_discount
    FOREIGN KEY (discount_id) REFERENCES discounts (id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB;

-- Name/size/price are COPIED here on purpose, so old receipts stay correct
-- even if you rename a product or change its price later.
CREATE TABLE order_items (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id      BIGINT UNSIGNED NOT NULL,
  variant_id    BIGINT UNSIGNED NULL,
  product_name  VARCHAR(120)  NOT NULL,
  size_label    VARCHAR(40)   NULL,
  temperature   ENUM('none','hot','iced') NOT NULL DEFAULT 'none',
  quantity      SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  unit_price    DECIMAL(10,2) NOT NULL,
  line_total    DECIMAL(10,2) NOT NULL,
  notes         VARCHAR(255)  NULL,                   -- "less sugar", "no ice"
  PRIMARY KEY (id),
  KEY idx_items_order (order_id),
  CONSTRAINT fk_items_order
    FOREIGN KEY (order_id) REFERENCES orders (id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_items_variant
    FOREIGN KEY (variant_id) REFERENCES product_variants (id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE order_item_addons (
  id             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_item_id  BIGINT UNSIGNED NOT NULL,
  addon_id       BIGINT UNSIGNED NULL,
  addon_name     VARCHAR(80)   NOT NULL,
  price          DECIMAL(10,2) NOT NULL,
  quantity       SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  PRIMARY KEY (id),
  KEY idx_oia_item (order_item_id),
  CONSTRAINT fk_oia_item
    FOREIGN KEY (order_item_id) REFERENCES order_items (id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_oia_addon
    FOREIGN KEY (addon_id) REFERENCES addons (id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB;

-- An order can have several payments (split bill, partial GCash + cash).
-- 'pending' = customer chose a method but the admin has not confirmed it yet.
CREATE TABLE payments (
  id               BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id         BIGINT UNSIGNED NOT NULL,
  method           ENUM('cash','gcash','card','other') NOT NULL DEFAULT 'cash',
  amount           DECIMAL(10,2) NOT NULL,
  amount_tendered  DECIMAL(10,2) NULL,                -- cash given by customer
  change_given     DECIMAL(10,2) NULL,
  reference_no     VARCHAR(60)   NULL,                -- GCash reference number
  status           ENUM('pending','paid','refunded','failed') NOT NULL DEFAULT 'pending',
  paid_at          DATETIME      NULL,
  created_at       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_payments_order (order_id),
  CONSTRAINT fk_payments_order
    FOREIGN KEY (order_id) REFERENCES orders (id)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB;

-- Log of every QR scan (good scans AND bad ones), so you can see who scanned
-- what and catch reused / expired / fake codes.
CREATE TABLE order_scans (
  id             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id       BIGINT UNSIGNED NULL,                -- NULL when the token matched no order
  scanned_token  VARCHAR(100)  NULL,                  -- what was scanned (cut to 100 chars in the app)
  scanned_by     BIGINT UNSIGNED NULL,
  result         ENUM('valid','already_validated','expired','cancelled','not_found') NOT NULL,
  scanned_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_scans_order (order_id),
  KEY idx_scans_time (scanned_at),
  CONSTRAINT fk_scans_order
    FOREIGN KEY (order_id) REFERENCES orders (id)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT fk_scans_user
    FOREIGN KEY (scanned_by) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB;

-- =====================================================================
--  HANDY VIEW: the whole menu flattened, ready for your app or a quick check
-- =====================================================================
CREATE VIEW v_menu AS
SELECT
  c.name        AS category,
  p.id          AS product_id,
  p.name        AS product,
  p.description,
  v.id          AS variant_id,
  s.name        AS size,
  v.temperature,
  v.price,
  (p.is_available AND v.is_available) AS is_available
FROM categories c
JOIN products p          ON p.category_id = c.id
JOIN product_variants v  ON v.product_id  = p.id
JOIN sizes s             ON s.id          = v.size_id
WHERE c.is_active = 1
ORDER BY c.display_order, p.sort_order, p.name, s.sort_order, v.temperature;
