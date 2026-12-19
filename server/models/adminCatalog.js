import pool from "../db/connection.js";

// Catalog queries for the admin catalog editor. Unlike models/catalog.js
// (what customers see), these include hidden categories, items, sizes and
// lengths.
// Nothing in the catalog is ever deleted: old orders point to items and
// variants, so admins hide them instead.

// ---------- Moving things up and down ----------

// Swaps one row with its neighbour in a list kept in order by sort_order, then
// renumbers the whole list 1, 2, 3... (like moveLanguage in models/languages.js).
//   listSql:   selects the ids of the list, in order, locking the rows
//   listArgs:  its parameters
//   updateSql: sets one row's sort_order ($1 = id, $2 = new position)
// Both SQL strings are fixed text from the functions below, never user input.
// Returns false (and changes nothing) if the row is already at that end.
async function moveInList(listSql, listArgs, updateSql, id, direction) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(listSql, listArgs);
    const ids = result.rows.map((row) => row.id);

    const from = ids.indexOf(id);
    const to = direction === "up" ? from - 1 : from + 1;
    if (from === -1 || to < 0 || to >= ids.length) {
      await client.query("ROLLBACK");
      return false;
    }
    [ids[from], ids[to]] = [ids[to], ids[from]]; // swap the two

    for (let i = 0; i < ids.length; i++) {
      await client.query(updateSql, [ids[i], i + 1]);
    }
    await client.query("COMMIT");
    return true;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

// ---------- Categories ----------

// The columns every admin category has. item_count counts hidden items too.
const CATEGORY_COLUMNS = `
  categories.id, categories.name, categories.active, categories.sort_order,
  (SELECT COUNT(*)::INTEGER FROM items WHERE items.category_id = categories.id) AS item_count`;

// Every category, hidden ones included, in display order.
export async function listAllCategories() {
  const result = await pool.query(
    `SELECT ${CATEGORY_COLUMNS} FROM categories ORDER BY sort_order, name, id`
  );
  return result.rows;
}

export async function findCategory(categoryId) {
  const result = await pool.query(
    `SELECT ${CATEGORY_COLUMNS} FROM categories WHERE id = $1`,
    [categoryId]
  );
  return result.rows[0] || null;
}

// True if another category already has this name, ignoring case.
// exceptId is the category being renamed (null when adding one).
export async function categoryNameTaken(name, exceptId) {
  const result = await pool.query(
    `SELECT 1 FROM categories
     WHERE LOWER(name) = LOWER($1) AND ($2::INTEGER IS NULL OR id <> $2)`,
    [name, exceptId]
  );
  return result.rows.length > 0;
}

// Adds a category at the end of the list. Returns its id.
export async function createCategory(name) {
  const result = await pool.query(
    `INSERT INTO categories (name, sort_order)
     VALUES ($1, (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM categories))
     RETURNING id`,
    [name]
  );
  return result.rows[0].id;
}

export async function renameCategory(categoryId, name) {
  await pool.query("UPDATE categories SET name = $2 WHERE id = $1", [categoryId, name]);
}

// Hiding a category hides everything in it from customers (models/catalog.js),
// without changing its items.
export async function setCategoryActive(categoryId, active) {
  await pool.query("UPDATE categories SET active = $2 WHERE id = $1", [categoryId, active]);
}

export function moveCategory(categoryId, direction) {
  return moveInList(
    "SELECT id FROM categories ORDER BY sort_order, name, id FOR UPDATE",
    [],
    "UPDATE categories SET sort_order = $2 WHERE id = $1",
    categoryId,
    direction
  );
}

// ---------- Items ----------

// The columns every admin item has. variant_count counts hidden sizes too;
// active_variant_count is how many customers can pick (an item with none
// doesn't show in the catalog). allows_custom_length: it can be cut to length.
const ITEM_COLUMNS = `
  items.id, items.name, items.active, items.sort_order, items.image_file,
  items.allows_custom_length,
  items.category_id, categories.name AS category_name, categories.active AS category_active,
  (SELECT COUNT(*)::INTEGER FROM item_variants v WHERE v.item_id = items.id) AS variant_count,
  (SELECT COUNT(*)::INTEGER FROM item_variants v WHERE v.item_id = items.id AND v.active)
    AS active_variant_count`;

// Every item in one category, hidden ones included, in display order.
export async function listItemsForAdmin(categoryId) {
  const result = await pool.query(
    `SELECT ${ITEM_COLUMNS}
     FROM items JOIN categories ON items.category_id = categories.id
     WHERE items.category_id = $1
     ORDER BY items.sort_order, items.name, items.id`,
    [categoryId]
  );
  return result.rows;
}

export async function findItemForAdmin(itemId) {
  const result = await pool.query(
    `SELECT ${ITEM_COLUMNS}
     FROM items JOIN categories ON items.category_id = categories.id
     WHERE items.id = $1`,
    [itemId]
  );
  return result.rows[0] || null;
}

// True if another item in the category already has this name, ignoring case.
// exceptId is the item being renamed or moved (null when adding one).
export async function itemNameTaken(categoryId, name, exceptId) {
  const result = await pool.query(
    `SELECT 1 FROM items
     WHERE category_id = $1 AND LOWER(name) = LOWER($2)
       AND ($3::INTEGER IS NULL OR id <> $3)`,
    [categoryId, name, exceptId]
  );
  return result.rows.length > 0;
}

// Adds an item at the end of its category. Returns its id. It has no sizes
// yet, so customers don't see it until one is added.
export async function createItem(categoryId, name) {
  const result = await pool.query(
    `INSERT INTO items (category_id, name, sort_order)
     VALUES ($1, $2, (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM items WHERE category_id = $1))
     RETURNING id`,
    [categoryId, name]
  );
  return result.rows[0].id;
}

export async function renameItem(itemId, name) {
  await pool.query("UPDATE items SET name = $2 WHERE id = $1", [itemId, name]);
}

export async function setItemActive(itemId, active) {
  await pool.query("UPDATE items SET active = $2 WHERE id = $1", [itemId, active]);
}

// Whether the store also cuts the item to any whole number of feet (pipe).
export async function setItemCutToLength(itemId, allowsCustomLength) {
  await pool.query("UPDATE items SET allows_custom_length = $2 WHERE id = $1", [
    itemId,
    allowsCustomLength,
  ]);
}

// Moves an item to another category, at the end of that category's list.
export async function moveItemToCategory(itemId, categoryId) {
  await pool.query(
    `UPDATE items
     SET category_id = $2,
         sort_order = (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM items WHERE category_id = $2)
     WHERE id = $1`,
    [itemId, categoryId]
  );
}

// Moves an item one place up or down within its category.
export function moveItem(item, direction) {
  return moveInList(
    "SELECT id FROM items WHERE category_id = $1 ORDER BY sort_order, name, id FOR UPDATE",
    [item.category_id],
    "UPDATE items SET sort_order = $2 WHERE id = $1",
    item.id,
    direction
  );
}

// Sets (or, with null, clears) the item's picture file name.
export async function setItemImage(itemId, imageFile) {
  await pool.query("UPDATE items SET image_file = $2 WHERE id = $1", [itemId, imageFile]);
}

// ---------- Sizes (item_variants) ----------

// The size codes, for the Size 1 / Size 2 menus. code is a number (0.25, 3),
// display is what customers see ('⅛"', '1"').
export async function listSizeCodes() {
  const result = await pool.query(
    "SELECT code::FLOAT8 AS code, display FROM size_codes ORDER BY code"
  );
  return result.rows;
}

export async function sizeCodeExists(code) {
  const result = await pool.query("SELECT 1 FROM size_codes WHERE code = $1", [code]);
  return result.rows.length > 0;
}

// The columns every admin variant has.
const VARIANT_COLUMNS = `
  item_variants.id, item_variants.item_id, item_variants.label,
  item_variants.size_code_1::FLOAT8 AS size_code_1,
  item_variants.size_code_2::FLOAT8 AS size_code_2,
  item_variants.active, item_variants.sort_order`;

// Every size of one item, hidden ones included, in display order.
export async function listVariantsForAdmin(itemId) {
  const result = await pool.query(
    `SELECT ${VARIANT_COLUMNS} FROM item_variants
     WHERE item_id = $1
     ORDER BY sort_order, label, id`,
    [itemId]
  );
  return result.rows;
}

export async function findVariantForAdmin(variantId) {
  const result = await pool.query(
    `SELECT ${VARIANT_COLUMNS} FROM item_variants WHERE id = $1`,
    [variantId]
  );
  return result.rows[0] || null;
}

// True if another size of the item already has this label, ignoring case.
// exceptId is the size being changed (null when adding one).
export async function variantLabelTaken(itemId, label, exceptId) {
  const result = await pool.query(
    `SELECT 1 FROM item_variants
     WHERE item_id = $1 AND LOWER(label) = LOWER($2)
       AND ($3::INTEGER IS NULL OR id <> $3)`,
    [itemId, label, exceptId]
  );
  return result.rows.length > 0;
}

// Adds a size at the end of the item's list. Returns its id.
export async function createVariant(itemId, { label, sizeCode1, sizeCode2 }) {
  const result = await pool.query(
    `INSERT INTO item_variants (item_id, label, size_code_1, size_code_2, sort_order)
     VALUES ($1, $2, $3, $4,
             (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM item_variants WHERE item_id = $1))
     RETURNING id`,
    [itemId, label, sizeCode1, sizeCode2]
  );
  return result.rows[0].id;
}

// Saves a size's label and size codes (the controller has already checked
// them and filled in the unchanged ones).
export async function updateVariant(variantId, { label, sizeCode1, sizeCode2 }) {
  await pool.query(
    `UPDATE item_variants
     SET label = $2, size_code_1 = $3, size_code_2 = $4
     WHERE id = $1`,
    [variantId, label, sizeCode1, sizeCode2]
  );
}

export async function setVariantActive(variantId, active) {
  await pool.query("UPDATE item_variants SET active = $2 WHERE id = $1", [variantId, active]);
}

// Moves a size one place up or down within its item.
export function moveVariant(variant, direction) {
  return moveInList(
    "SELECT id FROM item_variants WHERE item_id = $1 ORDER BY sort_order, label, id FOR UPDATE",
    [variant.item_id],
    "UPDATE item_variants SET sort_order = $2 WHERE id = $1",
    variant.id,
    direction
  );
}

// ---------- Stock lengths (item_lengths) ----------
// Pipe: the lengths an item comes in ("100 ft roll", "300 ft roll"). Every
// size of the item comes in each of them.

const LENGTH_COLUMNS = "id, item_id, label, active, sort_order";

// Every length of one item, hidden ones included, in display order.
export async function listLengthsForAdmin(itemId) {
  const result = await pool.query(
    `SELECT ${LENGTH_COLUMNS} FROM item_lengths
     WHERE item_id = $1
     ORDER BY sort_order, label, id`,
    [itemId]
  );
  return result.rows;
}

export async function findLengthForAdmin(lengthId) {
  const result = await pool.query(
    `SELECT ${LENGTH_COLUMNS} FROM item_lengths WHERE id = $1`,
    [lengthId]
  );
  return result.rows[0] || null;
}

// True if another length of the item already has this label, ignoring case.
// exceptId is the length being renamed (null when adding one).
export async function lengthLabelTaken(itemId, label, exceptId) {
  const result = await pool.query(
    `SELECT 1 FROM item_lengths
     WHERE item_id = $1 AND LOWER(label) = LOWER($2)
       AND ($3::INTEGER IS NULL OR id <> $3)`,
    [itemId, label, exceptId]
  );
  return result.rows.length > 0;
}

// Adds a length at the end of the item's list. Returns its id.
export async function createLength(itemId, label) {
  const result = await pool.query(
    `INSERT INTO item_lengths (item_id, label, sort_order)
     VALUES ($1, $2,
             (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM item_lengths WHERE item_id = $1))
     RETURNING id`,
    [itemId, label]
  );
  return result.rows[0].id;
}

export async function renameLength(lengthId, label) {
  await pool.query("UPDATE item_lengths SET label = $2 WHERE id = $1", [lengthId, label]);
}

export async function setLengthActive(lengthId, active) {
  await pool.query("UPDATE item_lengths SET active = $2 WHERE id = $1", [lengthId, active]);
}

// Moves a length one place up or down within its item.
export function moveLength(length, direction) {
  return moveInList(
    "SELECT id FROM item_lengths WHERE item_id = $1 ORDER BY sort_order, label, id FOR UPDATE",
    [length.item_id],
    "UPDATE item_lengths SET sort_order = $2 WHERE id = $1",
    length.id,
    direction
  );
}
