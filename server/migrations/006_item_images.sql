-- An optional picture for each item. image_file is just a file name, such as
-- 'pvc-90-elbow.jpg'; the file itself goes in client/public/images/items/.
-- NULL means the item has no picture yet, and the page shows a placeholder.
ALTER TABLE items ADD COLUMN image_file TEXT;
