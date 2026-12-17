-- Test catalog data (optional). Fills categories, items and variants so the
-- catalog has something to show. Run it after `npm run migrate` (see README).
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
INSERT INTO items (category_id, name, sort_order)
SELECT categories.id, v.item_name, v.sort_order
FROM (VALUES
  ('Fittings',    'PVC 90° Elbow, Slip x Slip',             1),
  ('Fittings',    'PVC Coupling, Slip x Slip',              2),
  ('Fittings',    'PVC Tee, Slip x Slip x Slip',            3),
  ('Fittings',    'PVC Reducing Tee, Slip x Slip x Thread', 4),
  ('Fittings',    'PVC Male Adapter, Slip x Thread',        5),
  ('Fittings',    'Poly 90° Elbow, Insert x Insert',        6),
  ('Fittings',    'Poly Coupling, Insert x Insert',         7),
  ('Fittings',    'Poly Tee, Insert x Insert x Insert',     8),
  ('Fittings',    'Poly Male Adapter, Insert x Thread',     9),
  ('Pipe',        'Schedule 40 PVC, 20 ft Stick',           1),
  ('Pipe',        'Schedule 40 PVC, Cut to Length',         2),
  ('Pipe',        'Poly Pipe, 100 ft Roll',                 3),
  ('Drainpipe',   'Sewer & Drain Pipe, 10 ft',              1),
  ('Drainpipe',   'Corrugated Drainpipe, 100 ft Roll',      2),
  ('Glue & Tape', 'PVC Primer',                             1),
  ('Glue & Tape', 'PVC Cement',                             2),
  ('Glue & Tape', 'Teflon Tape',                            3),
  ('Clamps',      'Stainless Hose Clamp',                   1),
  ('Timers',      'Irrigation Timer',                       1)
) AS v(category_name, item_name, sort_order)
JOIN categories ON categories.name = v.category_name
ON CONFLICT (category_id, name) DO NOTHING;

-- Variants, matched to their item by name. The label is what customers see;
-- size_code_1 / size_code_2 record the codes it was built from.
INSERT INTO item_variants (item_id, label, size_code_1, size_code_2, allows_custom_length, sort_order)
SELECT items.id, v.label, v.code_1, v.code_2, v.custom_length, v.sort_order
FROM (VALUES
  ('PVC 90° Elbow, Slip x Slip',              '½"',        1::NUMERIC, NULL::NUMERIC, FALSE, 1),
  ('PVC 90° Elbow, Slip x Slip',              '¾"',        2,    NULL, FALSE, 2),
  ('PVC 90° Elbow, Slip x Slip',              '1"',        3,    NULL, FALSE, 3),
  ('PVC 90° Elbow, Slip x Slip',              '1¼"',       4,    NULL, FALSE, 4),
  ('PVC 90° Elbow, Slip x Slip',              '1½"',       5,    NULL, FALSE, 5),
  ('PVC 90° Elbow, Slip x Slip',              '2"',        6,    NULL, FALSE, 6),
  ('PVC Coupling, Slip x Slip',               '½"',        1,    NULL, FALSE, 1),
  ('PVC Coupling, Slip x Slip',               '¾"',        2,    NULL, FALSE, 2),
  ('PVC Coupling, Slip x Slip',               '1"',        3,    NULL, FALSE, 3),
  ('PVC Coupling, Slip x Slip',               '2"',        6,    NULL, FALSE, 4),
  ('PVC Tee, Slip x Slip x Slip',             '½"',        1,    NULL, FALSE, 1),
  ('PVC Tee, Slip x Slip x Slip',             '¾"',        2,    NULL, FALSE, 2),
  ('PVC Tee, Slip x Slip x Slip',             '1"',        3,    NULL, FALSE, 3),
  ('PVC Reducing Tee, Slip x Slip x Thread',  '¾" x ½"',   2,    1,    FALSE, 1),
  ('PVC Reducing Tee, Slip x Slip x Thread',  '1" x ½"',   3,    1,    FALSE, 2),
  ('PVC Reducing Tee, Slip x Slip x Thread',  '1" x ¾"',   3,    2,    FALSE, 3),
  ('PVC Reducing Tee, Slip x Slip x Thread',  '2" x 1"',   6,    3,    FALSE, 4),
  ('PVC Male Adapter, Slip x Thread',         '½"',        1,    NULL, FALSE, 1),
  ('PVC Male Adapter, Slip x Thread',         '¾"',        2,    NULL, FALSE, 2),
  ('PVC Male Adapter, Slip x Thread',         '1"',        3,    NULL, FALSE, 3),
  ('PVC Male Adapter, Slip x Thread',         '1½"',       5,    NULL, FALSE, 4),
  ('Poly 90° Elbow, Insert x Insert',         '¾"',        2,    NULL, FALSE, 1),
  ('Poly 90° Elbow, Insert x Insert',         '1"',        3,    NULL, FALSE, 2),
  ('Poly Coupling, Insert x Insert',          '¾"',        2,    NULL, FALSE, 1),
  ('Poly Coupling, Insert x Insert',          '1"',        3,    NULL, FALSE, 2),
  ('Poly Tee, Insert x Insert x Insert',      '¾"',        2,    NULL, FALSE, 1),
  ('Poly Tee, Insert x Insert x Insert',      '1"',        3,    NULL, FALSE, 2),
  ('Poly Male Adapter, Insert x Thread',      '¾"',        2,    NULL, FALSE, 1),
  ('Poly Male Adapter, Insert x Thread',      '1"',        3,    NULL, FALSE, 2),
  ('Schedule 40 PVC, 20 ft Stick',            '½"',        1,    NULL, FALSE, 1),
  ('Schedule 40 PVC, 20 ft Stick',            '¾"',        2,    NULL, FALSE, 2),
  ('Schedule 40 PVC, 20 ft Stick',            '1"',        3,    NULL, FALSE, 3),
  ('Schedule 40 PVC, 20 ft Stick',            '1½"',       5,    NULL, FALSE, 4),
  ('Schedule 40 PVC, 20 ft Stick',            '2"',        6,    NULL, FALSE, 5),
  ('Schedule 40 PVC, Cut to Length',          '½"',        1,    NULL, TRUE,  1),
  ('Schedule 40 PVC, Cut to Length',          '¾"',        2,    NULL, TRUE,  2),
  ('Schedule 40 PVC, Cut to Length',          '1"',        3,    NULL, TRUE,  3),
  ('Schedule 40 PVC, Cut to Length',          '1½"',       5,    NULL, TRUE,  4),
  ('Schedule 40 PVC, Cut to Length',          '2"',        6,    NULL, TRUE,  5),
  ('Poly Pipe, 100 ft Roll',                  '¾"',        2,    NULL, FALSE, 1),
  ('Poly Pipe, 100 ft Roll',                  '1"',        3,    NULL, FALSE, 2),
  ('Sewer & Drain Pipe, 10 ft',               '3"',        8,    NULL, FALSE, 1),
  ('Sewer & Drain Pipe, 10 ft',               '4"',        9,    NULL, FALSE, 2),
  ('Corrugated Drainpipe, 100 ft Roll',       '3"',        8,    NULL, FALSE, 1),
  ('Corrugated Drainpipe, 100 ft Roll',       '4"',        9,    NULL, FALSE, 2),
  ('PVC Primer',                              '8 oz',      NULL, NULL, FALSE, 1),
  ('PVC Primer',                              '16 oz',     NULL, NULL, FALSE, 2),
  ('PVC Cement',                              '8 oz',      NULL, NULL, FALSE, 1),
  ('PVC Cement',                              '16 oz',     NULL, NULL, FALSE, 2),
  ('Teflon Tape',                             '½"',        1,    NULL, FALSE, 1),
  ('Teflon Tape',                             '¾"',        2,    NULL, FALSE, 2),
  ('Stainless Hose Clamp',                    '#8',        NULL, NULL, FALSE, 1),
  ('Stainless Hose Clamp',                    '#12',       NULL, NULL, FALSE, 2),
  ('Stainless Hose Clamp',                    '#16',       NULL, NULL, FALSE, 3),
  ('Irrigation Timer',                        '4 Station', NULL, NULL, FALSE, 1),
  ('Irrigation Timer',                        '6 Station', NULL, NULL, FALSE, 2),
  ('Irrigation Timer',                        '8 Station', NULL, NULL, FALSE, 3)
) AS v(item_name, label, code_1, code_2, custom_length, sort_order)
JOIN items ON items.name = v.item_name
ON CONFLICT (item_id, label) DO NOTHING;
