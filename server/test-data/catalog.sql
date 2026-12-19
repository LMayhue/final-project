-- Test catalog data. Fills categories, items, variants, pipe lengths and
-- fitting pictures so the catalog has something to show. `npm run migrate`
-- loads it (load-catalog.js) after the migrations, while the catalog is empty.
-- Safe to run more than once: rows that already exist are skipped.
--
-- Size codes (from migration 002): 1 = ½", 2 = ¾", 3 = 1", 4 = 1¼", 5 = 1½",
-- 6 = 2", 8 = 3", 9 = 4". Glue, clamps and timers don't use size codes.

INSERT INTO categories (name, sort_order) VALUES
  ('Fittings', 1),
  ('Pipe', 2),
  ('Drainpipe', 3),
  ('Glue & Tape', 4),
  ('Clamps', 5),
  ('Timers', 6)
ON CONFLICT (name) DO NOTHING;

-- Items, matched to their category by name.
-- cut: the store also cuts it to any whole number of feet (pipe).
INSERT INTO items (category_id, name, allows_custom_length, sort_order)
SELECT categories.id, v.item_name, v.cut, v.sort_order
FROM (VALUES
  ('Fittings',    'PVC 90° Elbow, Slip x Slip',             FALSE, 1),
  ('Fittings',    'PVC Coupling, Slip x Slip',              FALSE, 2),
  ('Fittings',    'PVC Tee, Slip x Slip x Slip',            FALSE, 3),
  ('Fittings',    'PVC Reducing Tee, Slip x Slip x Thread', FALSE, 4),
  ('Fittings',    'PVC Male Adapter, Slip x Thread',        FALSE, 5),
  ('Fittings',    'Poly 90° Elbow, Insert x Insert',        FALSE, 6),
  ('Fittings',    'Poly Coupling, Insert x Insert',         FALSE, 7),
  ('Fittings',    'Poly Tee, Insert x Insert x Insert',     FALSE, 8),
  ('Fittings',    'Poly Male Adapter, Insert x Thread',     FALSE, 9),
  ('Pipe',        'PVC Pipe',                               TRUE,  1),
  ('Pipe',        'Poly Pipe',                              TRUE,  2),
  ('Drainpipe',   'Sewer & Drain Pipe',                     TRUE,  1),
  ('Drainpipe',   'Corrugated Drainpipe',                   TRUE,  2),
  ('Glue & Tape', 'PVC Primer',                             FALSE, 1),
  ('Glue & Tape', 'PVC Cement',                             FALSE, 2),
  ('Glue & Tape', 'Teflon Tape',                            FALSE, 3),
  ('Clamps',      'Stainless Hose Clamp',                   FALSE, 1),
  ('Timers',      'Irrigation Timer',                       FALSE, 1)
) AS v(category_name, item_name, cut, sort_order)
JOIN categories ON categories.name = v.category_name
ON CONFLICT (category_id, name) DO NOTHING;

-- Variants, matched to their item by name. The label is what customers see;
-- size_code_1 / size_code_2 record the codes it was built from.
INSERT INTO item_variants (item_id, label, size_code_1, size_code_2, sort_order)
SELECT items.id, v.label, v.code_1, v.code_2, v.sort_order
FROM (VALUES
  ('PVC 90° Elbow, Slip x Slip',             '½"',        1::NUMERIC, NULL::NUMERIC, 1),
  ('PVC 90° Elbow, Slip x Slip',             '¾"',        2,    NULL, 2),
  ('PVC 90° Elbow, Slip x Slip',             '1"',        3,    NULL, 3),
  ('PVC 90° Elbow, Slip x Slip',             '1¼"',       4,    NULL, 4),
  ('PVC 90° Elbow, Slip x Slip',             '1½"',       5,    NULL, 5),
  ('PVC 90° Elbow, Slip x Slip',             '2"',        6,    NULL, 6),
  ('PVC Coupling, Slip x Slip',              '½"',        1,    NULL, 1),
  ('PVC Coupling, Slip x Slip',              '¾"',        2,    NULL, 2),
  ('PVC Coupling, Slip x Slip',              '1"',        3,    NULL, 3),
  ('PVC Coupling, Slip x Slip',              '2"',        6,    NULL, 4),
  ('PVC Tee, Slip x Slip x Slip',            '½"',        1,    NULL, 1),
  ('PVC Tee, Slip x Slip x Slip',            '¾"',        2,    NULL, 2),
  ('PVC Tee, Slip x Slip x Slip',            '1"',        3,    NULL, 3),
  ('PVC Reducing Tee, Slip x Slip x Thread', '¾" x ½"',   2,    1,    1),
  ('PVC Reducing Tee, Slip x Slip x Thread', '1" x ½"',   3,    1,    2),
  ('PVC Reducing Tee, Slip x Slip x Thread', '1" x ¾"',   3,    2,    3),
  ('PVC Reducing Tee, Slip x Slip x Thread', '2" x 1"',   6,    3,    4),
  ('PVC Male Adapter, Slip x Thread',        '½"',        1,    NULL, 1),
  ('PVC Male Adapter, Slip x Thread',        '¾"',        2,    NULL, 2),
  ('PVC Male Adapter, Slip x Thread',        '1"',        3,    NULL, 3),
  ('PVC Male Adapter, Slip x Thread',        '1½"',       5,    NULL, 4),
  ('Poly 90° Elbow, Insert x Insert',        '¾"',        2,    NULL, 1),
  ('Poly 90° Elbow, Insert x Insert',        '1"',        3,    NULL, 2),
  ('Poly Coupling, Insert x Insert',         '¾"',        2,    NULL, 1),
  ('Poly Coupling, Insert x Insert',         '1"',        3,    NULL, 2),
  ('Poly Tee, Insert x Insert x Insert',     '¾"',        2,    NULL, 1),
  ('Poly Tee, Insert x Insert x Insert',     '1"',        3,    NULL, 2),
  ('Poly Male Adapter, Insert x Thread',     '¾"',        2,    NULL, 1),
  ('Poly Male Adapter, Insert x Thread',     '1"',        3,    NULL, 2),
  ('PVC Pipe',                               '½"',        1,    NULL, 1),
  ('PVC Pipe',                               '¾"',        2,    NULL, 2),
  ('PVC Pipe',                               '1"',        3,    NULL, 3),
  ('PVC Pipe',                               '1½"',       5,    NULL, 4),
  ('PVC Pipe',                               '2"',        6,    NULL, 5),
  ('Poly Pipe',                              '¾"',        2,    NULL, 1),
  ('Poly Pipe',                              '1"',        3,    NULL, 2),
  ('Sewer & Drain Pipe',                     '3"',        8,    NULL, 1),
  ('Sewer & Drain Pipe',                     '4"',        9,    NULL, 2),
  ('Corrugated Drainpipe',                   '3"',        8,    NULL, 1),
  ('Corrugated Drainpipe',                   '4"',        9,    NULL, 2),
  ('PVC Primer',                             '8 oz',      NULL, NULL, 1),
  ('PVC Primer',                             '16 oz',     NULL, NULL, 2),
  ('PVC Cement',                             '8 oz',      NULL, NULL, 1),
  ('PVC Cement',                             '16 oz',     NULL, NULL, 2),
  ('Teflon Tape',                            '½"',        1,    NULL, 1),
  ('Teflon Tape',                            '¾"',        2,    NULL, 2),
  ('Stainless Hose Clamp',                   '#8',        NULL, NULL, 1),
  ('Stainless Hose Clamp',                   '#12',       NULL, NULL, 2),
  ('Stainless Hose Clamp',                   '#16',       NULL, NULL, 3),
  ('Irrigation Timer',                       '4 Station', NULL, NULL, 1),
  ('Irrigation Timer',                       '6 Station', NULL, NULL, 2),
  ('Irrigation Timer',                       '8 Station', NULL, NULL, 3)
) AS v(item_name, label, code_1, code_2, sort_order)
JOIN items ON items.name = v.item_name
ON CONFLICT (item_id, label) DO NOTHING;

-- Stock lengths of the pipe items, matched to their item by name. Every size
-- of an item comes in each of its lengths.
INSERT INTO item_lengths (item_id, label, sort_order)
SELECT items.id, v.label, v.sort_order
FROM (VALUES
  ('PVC Pipe',             '20 ft stick', 1),
  ('Poly Pipe',            '100 ft roll', 1),
  ('Poly Pipe',            '300 ft roll', 2),
  ('Sewer & Drain Pipe',   '10 ft',       1),
  ('Corrugated Drainpipe', '100 ft roll', 1)
) AS v(item_name, label, sort_order)
JOIN items ON items.name = v.item_name
ON CONFLICT (item_id, (LOWER(label))) DO NOTHING;

-- Pictures of the fittings, in client/public/images/items/. Only items with no
-- picture get one, so a picture an admin uploaded is never replaced.
UPDATE items SET image_file = v.image_file
FROM (VALUES
  ('PVC 90° Elbow, Slip x Slip',             'pvc-90-elbow.svg'),
  ('PVC Coupling, Slip x Slip',              'pvc-coupling.svg'),
  ('PVC Tee, Slip x Slip x Slip',            'pvc-tee.svg'),
  ('PVC Reducing Tee, Slip x Slip x Thread', 'pvc-reducing-tee.svg'),
  ('PVC Male Adapter, Slip x Thread',        'pvc-male-adapter.svg'),
  ('Poly 90° Elbow, Insert x Insert',        'poly-90-elbow.svg'),
  ('Poly Coupling, Insert x Insert',         'poly-coupling.svg'),
  ('Poly Tee, Insert x Insert x Insert',     'poly-tee.svg'),
  ('Poly Male Adapter, Insert x Thread',     'poly-male-adapter.svg')
) AS v(item_name, image_file)
WHERE items.name = v.item_name AND items.image_file IS NULL;
