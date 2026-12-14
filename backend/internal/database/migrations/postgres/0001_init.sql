-- Backstreet Rest: initial schema (PostgreSQL)
-- Keep in sync with ../sqlite/0001_init.sql. IDs are UUID strings, money is numeric,
-- timestamps are always written in UTC by the application.

CREATE TABLE branches (
  id                     TEXT PRIMARY KEY,
  name                   TEXT NOT NULL,
  vat_percent            NUMERIC NOT NULL DEFAULT 5,
  service_charge_percent NUMERIC NOT NULL DEFAULT 0,
  delivery_charge        NUMERIC NOT NULL DEFAULT 60,
  payments_test_mode     BOOLEAN NOT NULL DEFAULT TRUE,
  wifi_name              TEXT,
  wifi_password          TEXT,
  special_en             TEXT,
  special_bn             TEXT,
  special_zh             TEXT,
  opening_hours          TEXT NOT NULL DEFAULT '{}',   -- JSON: {"mon":{"open":"10:00","close":"22:00","closed":false},...}
  store_status           TEXT NOT NULL DEFAULT 'auto', -- auto | open | closed
  closed_message         TEXT,
  bkash_number           TEXT,
  nagad_number           TEXT,
  phone                  TEXT,
  address                TEXT,
  facebook_url           TEXT,
  popup_on               BOOLEAN NOT NULL DEFAULT FALSE,
  popup_title            TEXT,
  popup_text             TEXT,
  popup_code             TEXT,
  created_at             TIMESTAMPTZ NOT NULL
);

CREATE TABLE staff (
  id            TEXT PRIMARY KEY,
  branch_id     TEXT NOT NULL REFERENCES branches(id),
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name     TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'cashier' CHECK (role IN ('cashier','kitchen','manager')),
  active        BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL
);

CREATE TABLE categories (
  id         TEXT PRIMARY KEY,
  branch_id  TEXT NOT NULL REFERENCES branches(id),
  name_en    TEXT NOT NULL,
  name_bn    TEXT NOT NULL,
  name_zh    TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE menu_items (
  id             TEXT PRIMARY KEY,
  branch_id      TEXT NOT NULL REFERENCES branches(id),
  category_id    TEXT REFERENCES categories(id) ON DELETE SET NULL,
  name_en        TEXT NOT NULL,
  name_bn        TEXT NOT NULL,
  name_zh        TEXT NOT NULL,
  description_en TEXT,
  description_bn TEXT,
  description_zh TEXT,
  price          NUMERIC NOT NULL,
  old_price      NUMERIC,
  is_available   BOOLEAN NOT NULL DEFAULT TRUE,
  featured       BOOLEAN NOT NULL DEFAULT FALSE,
  image_url      TEXT,
  stock_qty      INTEGER,
  low_stock_at   INTEGER NOT NULL DEFAULT 5,
  created_at     TIMESTAMPTZ NOT NULL
);
CREATE INDEX idx_menu_items_branch ON menu_items(branch_id);

CREATE TABLE dining_tables (
  id        TEXT PRIMARY KEY,
  branch_id TEXT NOT NULL REFERENCES branches(id),
  number    INTEGER NOT NULL,
  seats     INTEGER NOT NULL DEFAULT 4,
  qr_token  TEXT NOT NULL UNIQUE,
  UNIQUE (branch_id, number)
);

CREATE TABLE riders (
  id         TEXT PRIMARY KEY,
  branch_id  TEXT NOT NULL REFERENCES branches(id),
  name       TEXT NOT NULL,
  phone      TEXT,
  active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE promo_codes (
  id           TEXT PRIMARY KEY,
  branch_id    TEXT NOT NULL REFERENCES branches(id),
  code         TEXT NOT NULL,
  kind         TEXT NOT NULL CHECK (kind IN ('percent','flat')),
  value        NUMERIC NOT NULL,
  min_order    NUMERIC NOT NULL DEFAULT 0,
  max_discount NUMERIC,
  max_uses     INTEGER,
  starts_at    TIMESTAMPTZ,
  ends_at      TIMESTAMPTZ,
  active       BOOLEAN NOT NULL DEFAULT TRUE,
  show_on_web  BOOLEAN NOT NULL DEFAULT FALSE,
  item_ids     TEXT NOT NULL DEFAULT '[]', -- JSON array of menu item ids; empty = whole order
  note         TEXT,
  created_at   TIMESTAMPTZ NOT NULL
);
CREATE UNIQUE INDEX idx_promo_code ON promo_codes(branch_id, code);

CREATE TABLE orders (
  id              TEXT PRIMARY KEY,
  public_id       TEXT NOT NULL UNIQUE,
  branch_id       TEXT NOT NULL REFERENCES branches(id),
  order_no        BIGINT NOT NULL,
  type            TEXT NOT NULL DEFAULT 'dine_in' CHECK (type IN ('dine_in','takeaway','delivery')),
  source          TEXT NOT NULL DEFAULT 'pos',     -- pos | phone | qr | web
  status          TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('pending','new','preparing','ready','out_for_delivery','delivered','served','paid','cancelled')),
  table_id        TEXT REFERENCES dining_tables(id) ON DELETE SET NULL,
  rider_id        TEXT REFERENCES riders(id) ON DELETE SET NULL,
  created_by      TEXT REFERENCES staff(id) ON DELETE SET NULL,
  guests          INTEGER,
  lang            TEXT,
  note            TEXT,
  customer_name   TEXT,
  customer_phone  TEXT,
  address         TEXT,
  subtotal        NUMERIC NOT NULL DEFAULT 0,
  discount        NUMERIC NOT NULL DEFAULT 0,
  vat             NUMERIC NOT NULL DEFAULT 0,
  service_charge  NUMERIC NOT NULL DEFAULT 0,
  delivery_charge NUMERIC NOT NULL DEFAULT 0,
  total           NUMERIC NOT NULL DEFAULT 0,
  promo_code      TEXT,
  payment_status  TEXT NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid','paid')),
  payment_method  TEXT CHECK (payment_method IN ('cash','bkash','nagad','card')),
  payment_ref     TEXT,
  cancel_reason   TEXT,
  created_at      TIMESTAMPTZ NOT NULL,
  accepted_at     TIMESTAMPTZ,
  started_at      TIMESTAMPTZ,
  ready_at        TIMESTAMPTZ,
  served_at       TIMESTAMPTZ,
  out_at          TIMESTAMPTZ,
  delivered_at    TIMESTAMPTZ,
  paid_at         TIMESTAMPTZ,
  closed_at       TIMESTAMPTZ,
  cancelled_at    TIMESTAMPTZ,
  UNIQUE (branch_id, order_no)
);
CREATE INDEX idx_orders_branch_created ON orders(branch_id, created_at);
CREATE INDEX idx_orders_status ON orders(branch_id, status);
CREATE INDEX idx_orders_phone ON orders(customer_phone);

CREATE TABLE order_items (
  id           TEXT PRIMARY KEY,
  order_id     TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  menu_item_id TEXT NOT NULL REFERENCES menu_items(id),
  qty          INTEGER NOT NULL,
  unit_price   NUMERIC NOT NULL,
  note         TEXT,
  status       TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting','preparing','ready','served','cancelled')),
  ready_at     TIMESTAMPTZ
);
CREATE INDEX idx_order_items_order ON order_items(order_id);

CREATE TABLE service_requests (
  id         TEXT PRIMARY KEY,
  branch_id  TEXT NOT NULL REFERENCES branches(id),
  table_id   TEXT NOT NULL REFERENCES dining_tables(id) ON DELETE CASCADE,
  kind       TEXT NOT NULL CHECK (kind IN ('waiter','bill')),
  created_at TIMESTAMPTZ NOT NULL,
  done_at    TIMESTAMPTZ
);

CREATE TABLE web_customers (
  phone         TEXT PRIMARY KEY,
  name          TEXT,
  saved_place   TEXT,
  created_at    TIMESTAMPTZ NOT NULL,
  last_order_at TIMESTAMPTZ
);

CREATE TABLE web_otps (
  id         TEXT PRIMARY KEY,
  phone      TEXT NOT NULL,
  code_hash  TEXT NOT NULL,
  attempts   INTEGER NOT NULL DEFAULT 0,
  ip         TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX idx_web_otps_phone ON web_otps(phone, created_at);

CREATE TABLE web_sessions (
  token_hash TEXT PRIMARY KEY,
  phone      TEXT NOT NULL REFERENCES web_customers(phone) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL
);
