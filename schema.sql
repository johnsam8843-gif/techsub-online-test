-- TEST ONLY — optional Neon schema for the free online test.
-- Run this once in the Neon dashboard SQL Editor (see SETUP.md, Step 2).
-- It creates one small test table. It contains no real products, no
-- Facebook/WordPress data, and no personal data. Safe to delete any time.
CREATE TABLE IF NOT EXISTS test_products (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  price_kobo INTEGER,
  max_cost_per_order INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
