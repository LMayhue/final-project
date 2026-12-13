-- Shopping carts and orders.

-- A customer's cart, saved in the database so it follows them across devices.
CREATE TABLE cart_items (
  id             SERIAL PRIMARY KEY,
  user_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  variant_id     INTEGER NOT NULL REFERENCES item_variants(id) ON DELETE CASCADE,
  quantity       INTEGER NOT NULL CHECK (quantity > 0),
  custom_length  NUMERIC(6, 2) CHECK (custom_length > 0),   -- feet; only for cut-to-length pipe
  added_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- The same variant at the same length appears in a cart only once; adding it again
-- increases the quantity instead. COALESCE is needed because UNIQUE treats NULLs as different.
CREATE UNIQUE INDEX cart_items_one_row_per_variant_idx
  ON cart_items (user_id, variant_id, COALESCE(custom_length, 0));

CREATE TABLE orders (
  id            SERIAL PRIMARY KEY,
  user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,   -- deleting a user deletes their orders
  status        TEXT NOT NULL DEFAULT 'submitted'
                CHECK (status IN ('submitted', 'in_progress', 'ready', 'picked_up', 'cancelled')),
  pickup_date   DATE NOT NULL,
  notes         TEXT,
  cancelled_at  TIMESTAMPTZ,                                               -- drives the 48-hour cleanup
  cancelled_by  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- cancelled_at is set exactly when the order is cancelled.
  CONSTRAINT cancelled_at_matches_status
    CHECK ((status = 'cancelled') = (cancelled_at IS NOT NULL))
);

CREATE INDEX orders_user_id_idx ON orders (user_id);
CREATE INDEX orders_status_pickup_date_idx ON orders (status, pickup_date);   -- staff order queue

-- The parts in an order, copied from the cart when the order is submitted.
-- A variant used by any order can't be deleted (ON DELETE RESTRICT); admins hide it instead.
CREATE TABLE order_items (
  id             SERIAL PRIMARY KEY,
  order_id       INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  variant_id     INTEGER NOT NULL REFERENCES item_variants(id) ON DELETE RESTRICT,
  quantity       INTEGER NOT NULL CHECK (quantity > 0),
  custom_length  NUMERIC(6, 2) CHECK (custom_length > 0)   -- feet
);

CREATE INDEX order_items_order_id_idx ON order_items (order_id);
