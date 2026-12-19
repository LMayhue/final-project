-- Admins can now edit the catalog (the admin Catalog pages).
--
-- Categories can be hidden, like items and variants: a hidden category and
-- everything in it disappear from the catalog, but stay in the database so
-- old orders still point to them. Nothing in the catalog is ever deleted.
ALTER TABLE categories ADD COLUMN active BOOLEAN NOT NULL DEFAULT TRUE;

-- Names get the same kind of rules as language names (migration 009):
--   - unique ignoring case: no two categories, no two items in one category,
--     and no two sizes of one item may differ only in capitals
--   - a length limit: categories 1-50 characters, items and size labels 1-100
CREATE UNIQUE INDEX categories_name_lower_idx ON categories (LOWER(name));
CREATE UNIQUE INDEX items_category_name_lower_idx ON items (category_id, LOWER(name));
CREATE UNIQUE INDEX item_variants_item_label_lower_idx ON item_variants (item_id, LOWER(label));

ALTER TABLE categories
  ADD CONSTRAINT categories_name_length CHECK (char_length(name) BETWEEN 1 AND 50);
ALTER TABLE items
  ADD CONSTRAINT items_name_length CHECK (char_length(name) BETWEEN 1 AND 100);
ALTER TABLE item_variants
  ADD CONSTRAINT item_variants_label_length CHECK (char_length(label) BETWEEN 1 AND 100);
