-- Parts catalog: size codes, categories, items, and the variants customers order.

-- The store's internal size codes and the real pipe size each one stands for.
-- Customers only ever see the display value.
CREATE TABLE size_codes (
  code     NUMERIC(4, 2) PRIMARY KEY,
  display  TEXT NOT NULL
);

INSERT INTO size_codes (code, display) VALUES
  (0.25, '⅛"'),
  (0.5,  '¼"'),
  (0.75, '⅜"'),
  (1,    '½"'),
  (2,    '¾"'),
  (3,    '1"'),
  (4,    '1¼"'),
  (5,    '1½"'),
  (6,    '2"'),
  (7,    '2½"'),
  (8,    '3"'),
  (9,    '4"'),
  (10,   '5"'),   -- exists in the store's system but no item uses it yet
  (11,   '6"');

CREATE TABLE categories (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL UNIQUE,
  sort_order  INTEGER NOT NULL DEFAULT 0
);

-- A product, e.g. "Reducing Tee SST". What the customer actually orders is a variant.
CREATE TABLE items (
  id           SERIAL PRIMARY KEY,
  category_id  INTEGER NOT NULL REFERENCES categories(id),
  name         TEXT NOT NULL,
  active       BOOLEAN NOT NULL DEFAULT TRUE,   -- hide instead of delete; old orders still point here
  sort_order   INTEGER NOT NULL DEFAULT 0,
  UNIQUE (category_id, name)
);

CREATE INDEX items_category_id_idx ON items (category_id);

-- One orderable size/version of an item.
-- label is what the customer sees, e.g. '1" slip x ½" thread'.
-- size_code_1 / size_code_2 record the size codes the label was built from (NULL for items
-- that don't use size codes, such as glue, clamps and timers).
CREATE TABLE item_variants (
  id                    SERIAL PRIMARY KEY,
  item_id               INTEGER NOT NULL REFERENCES items(id),
  label                 TEXT NOT NULL,
  size_code_1           NUMERIC(4, 2) REFERENCES size_codes(code),
  size_code_2           NUMERIC(4, 2) REFERENCES size_codes(code),
  allows_custom_length  BOOLEAN NOT NULL DEFAULT FALSE,   -- pipe the store cuts to any length
  active                BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order            INTEGER NOT NULL DEFAULT 0,
  UNIQUE (item_id, label),

  -- A second size only makes sense if there is a first one.
  CONSTRAINT size_code_2_needs_size_code_1
    CHECK (size_code_2 IS NULL OR size_code_1 IS NOT NULL)
);

CREATE INDEX item_variants_item_id_idx ON item_variants (item_id);
