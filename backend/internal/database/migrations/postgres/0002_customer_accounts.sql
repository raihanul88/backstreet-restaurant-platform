-- Customer accounts move from phone + SMS code to email + password.
-- The phone-based tables only ever held test data, so they are replaced.
-- Keep in sync with ../sqlite/0002_customer_accounts.sql.

DROP TABLE web_sessions;
DROP TABLE web_otps;
DROP TABLE web_customers;

CREATE TABLE customers (
  id            TEXT PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,      -- stored lower-case
  password_hash TEXT NOT NULL,
  name          TEXT NOT NULL,
  phone         TEXT,                      -- optional, for delivery riders
  saved_place   TEXT,
  created_at    TIMESTAMPTZ NOT NULL,
  last_order_at TIMESTAMPTZ
);

CREATE TABLE customer_sessions (
  token_hash  TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL,
  expires_at  TIMESTAMPTZ NOT NULL
);
CREATE INDEX idx_customer_sessions_customer ON customer_sessions(customer_id);

ALTER TABLE orders ADD COLUMN customer_id TEXT REFERENCES customers(id) ON DELETE SET NULL;
CREATE INDEX idx_orders_customer ON orders(customer_id);
