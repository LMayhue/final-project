-- Pipe sizes get a stock length, so one pipe item can be sold both ways:
-- as it comes from the supplier (a "20 ft stick", a "100 ft roll") and cut to
-- any whole number of feet. The customer picks a size, then a length.
--
-- A size now has two independent settings:
--   stock_length          the length it comes in, as text ("20 ft stick"), or
--                         NULL for things that aren't sold by length
--   allows_custom_length  the store also cuts it to a length the customer types
-- A cart or order line with no custom_length is the stock length; a line with
-- one is cut pipe. (cart_items already keeps the two as separate lines: see
-- cart_items_one_row_per_variant_idx in migration 003.)
ALTER TABLE item_variants
  ADD COLUMN stock_length TEXT
  CONSTRAINT item_variants_stock_length_length
    CHECK (char_length(stock_length) BETWEEN 1 AND 50);

-- The rest changes the test catalog (server/test-data/catalog.sql), if it was
-- loaded: before this, cut pipe was its own item ("Schedule 40 PVC, Cut to
-- Length") next to the 20 ft sticks. On a new database these statements find
-- no rows and change nothing; catalog.sql already has the new layout.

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

-- Every pipe size can now be bought at its stock length or cut to length.
UPDATE item_variants SET stock_length = v.stock_length, allows_custom_length = TRUE
FROM items, (VALUES
  ('Schedule 40 PVC, 20 ft Stick',      '20 ft stick'),
  ('Poly Pipe, 100 ft Roll',            '100 ft roll'),
  ('Sewer & Drain Pipe, 10 ft',         '10 ft'),
  ('Corrugated Drainpipe, 100 ft Roll', '100 ft roll')
) AS v(item_name, stock_length)
WHERE item_variants.item_id = items.id AND items.name = v.item_name;

-- The item names drop the length, since it's now picked on the item's page.
UPDATE items SET name = v.new_name
FROM (VALUES
  ('Schedule 40 PVC, 20 ft Stick',      'PVC Pipe'),
  ('Poly Pipe, 100 ft Roll',            'Poly Pipe'),
  ('Sewer & Drain Pipe, 10 ft',         'Sewer & Drain Pipe'),
  ('Corrugated Drainpipe, 100 ft Roll', 'Corrugated Drainpipe')
) AS v(old_name, new_name)
WHERE items.name = v.old_name;
