-- Pipe lengths. A pipe item now has two lists that admins edit separately:
-- its sizes (item_variants: ½", ¾", ...) and its stock lengths (item_lengths:
-- "100 ft roll", "300 ft roll", ...). Every size comes in every length. The
-- item can also be cut to length (items.allows_custom_length): the customer
-- types a whole number of feet instead of picking a stock length.
--
-- On the item's page the customer picks a size, then a length. A cart or
-- order line records the stock length it was picked at (length_id) or the
-- feet it's cut to (custom_length), never both. Things that aren't sold by
-- length (fittings, glue) have neither.

-- Cut to length moves from each size to the whole item.
ALTER TABLE items ADD COLUMN allows_custom_length BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE items SET allows_custom_length = TRUE
WHERE EXISTS (
  SELECT 1 FROM item_variants
  WHERE item_variants.item_id = items.id AND item_variants.allows_custom_length
);
ALTER TABLE item_variants DROP COLUMN allows_custom_length;

-- An item's stock lengths. Like sizes, they're hidden, never deleted, since
-- old orders point to them. Labels are unique within an item, ignoring case.
CREATE TABLE item_lengths (
  id          SERIAL PRIMARY KEY,
  item_id     INTEGER NOT NULL REFERENCES items(id),
  label       TEXT NOT NULL CHECK (char_length(label) BETWEEN 1 AND 50),   -- e.g. "20 ft stick"
  active      BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order  INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX item_lengths_item_label_lower_idx ON item_lengths (item_id, LOWER(label));

-- The length a cart or order line was picked at. A cart line goes with its
-- length if that's ever deleted; an order line keeps it (RESTRICT).
ALTER TABLE cart_items
  ADD COLUMN length_id INTEGER REFERENCES item_lengths(id) ON DELETE CASCADE,
  ADD CONSTRAINT cart_items_one_kind_of_length CHECK (length_id IS NULL OR custom_length IS NULL);
ALTER TABLE order_items
  ADD COLUMN length_id INTEGER REFERENCES item_lengths(id) ON DELETE RESTRICT,
  ADD CONSTRAINT order_items_one_kind_of_length CHECK (length_id IS NULL OR custom_length IS NULL);

-- One cart line per size per length: a 100 ft roll, a 300 ft roll and a
-- 25 ft cut of the same size are three lines. (Replaces migration 003's index.)
DROP INDEX cart_items_one_row_per_variant_idx;
CREATE UNIQUE INDEX cart_items_one_row_per_variant_idx
  ON cart_items (user_id, variant_id, COALESCE(length_id, 0), COALESCE(custom_length, 0));

-- The rest changes the test catalog (server/test-data/catalog.sql), if it was
-- loaded: before this, cut pipe was its own item ("Schedule 40 PVC, Cut to
-- Length") next to the 20 ft sticks, and lengths were part of item names. On
-- a new database these statements find no rows and change nothing;
-- catalog.sql already has the new layout.

-- Cut-to-length cart and order lines move to the stick item's size with the
-- same size code. Their custom_length stays, so they are still cut pipe.
-- Nothing is lost: old orders keep their lines and lengths.
UPDATE cart_items
SET variant_id = stick.id
FROM item_variants cut
JOIN items cut_item ON cut.item_id = cut_item.id
JOIN item_variants stick ON stick.size_code_1 = cut.size_code_1
JOIN items stick_item ON stick.item_id = stick_item.id
WHERE cart_items.variant_id = cut.id
  AND cut_item.name = 'Schedule 40 PVC, Cut to Length'
  AND stick_item.name = 'Schedule 40 PVC, 20 ft Stick'
  AND stick_item.category_id = cut_item.category_id;

UPDATE order_items
SET variant_id = stick.id
FROM item_variants cut
JOIN items cut_item ON cut.item_id = cut_item.id
JOIN item_variants stick ON stick.size_code_1 = cut.size_code_1
JOIN items stick_item ON stick.item_id = stick_item.id
WHERE order_items.variant_id = cut.id
  AND cut_item.name = 'Schedule 40 PVC, Cut to Length'
  AND stick_item.name = 'Schedule 40 PVC, 20 ft Stick'
  AND stick_item.category_id = cut_item.category_id;

-- The old cut-to-length item is hidden, never deleted (catalog rule).
UPDATE item_variants SET active = FALSE
WHERE item_id IN (SELECT id FROM items WHERE name = 'Schedule 40 PVC, Cut to Length');
UPDATE items SET active = FALSE WHERE name = 'Schedule 40 PVC, Cut to Length';

-- Each pipe item gets the length that was in its name, and can be cut.
INSERT INTO item_lengths (item_id, label, sort_order)
SELECT items.id, v.length_label, 1
FROM items, (VALUES
  ('Schedule 40 PVC, 20 ft Stick',      '20 ft stick'),
  ('Poly Pipe, 100 ft Roll',            '100 ft roll'),
  ('Sewer & Drain Pipe, 10 ft',         '10 ft'),
  ('Corrugated Drainpipe, 100 ft Roll', '100 ft roll')
) AS v(item_name, length_label)
WHERE items.name = v.item_name;

UPDATE items SET allows_custom_length = TRUE
WHERE name IN ('Schedule 40 PVC, 20 ft Stick', 'Poly Pipe, 100 ft Roll',
               'Sewer & Drain Pipe, 10 ft', 'Corrugated Drainpipe, 100 ft Roll');

-- Their existing lines that weren't cut were bought at that length.
UPDATE cart_items SET length_id = item_lengths.id
FROM item_variants, item_lengths
WHERE cart_items.variant_id = item_variants.id
  AND item_lengths.item_id = item_variants.item_id
  AND cart_items.custom_length IS NULL;

UPDATE order_items SET length_id = item_lengths.id
FROM item_variants, item_lengths
WHERE order_items.variant_id = item_variants.id
  AND item_lengths.item_id = item_variants.item_id
  AND order_items.custom_length IS NULL;

-- The item names drop the length, since it's now picked on the item's page.
UPDATE items SET name = v.new_name
FROM (VALUES
  ('Schedule 40 PVC, 20 ft Stick',      'PVC Pipe'),
  ('Poly Pipe, 100 ft Roll',            'Poly Pipe'),
  ('Sewer & Drain Pipe, 10 ft',         'Sewer & Drain Pipe'),
  ('Corrugated Drainpipe, 100 ft Roll', 'Corrugated Drainpipe')
) AS v(old_name, new_name)
WHERE items.name = v.old_name;
