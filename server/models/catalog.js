import pool from "../db/connection.js";

// Read-only catalog queries. Customers and guests only ever see active
// categories, items and variants; hidden ones stay in the database so old
// orders can still point to them. Hiding a category hides everything in it.
// (Admins edit the catalog through models/adminCatalog.js.)

// The shown categories, in the store's display order.
export async function listCategories() {
  const result = await pool.query(
    "SELECT id, name FROM categories WHERE active ORDER BY sort_order, name"
  );
  return result.rows;
}

// One shown category, or null if it doesn't exist or is hidden.
export async function findCategoryById(id) {
  const result = await pool.query(
    "SELECT id, name FROM categories WHERE id = $1 AND active",
    [id]
  );
  return result.rows[0] || null;
}

// The active items in one category. Items with no active variants are left out,
// since there would be nothing to order.
export async function listItemsInCategory(categoryId) {
  const result = await pool.query(
    `SELECT items.id, items.name
     FROM items
     WHERE items.category_id = $1
       AND items.active
       AND EXISTS (
         SELECT 1 FROM item_variants
         WHERE item_variants.item_id = items.id AND item_variants.active
       )
     ORDER BY items.sort_order, items.name`,
    [categoryId]
  );
  return result.rows;
}

// One active item with its category name, or null if it doesn't exist or it or
// its category is hidden. allows_custom_length: the store also cuts it to any
// whole number of feet (pipe).
export async function findItemById(id) {
  const result = await pool.query(
    `SELECT items.id, items.name, items.image_file, items.allows_custom_length,
            items.category_id, categories.name AS category_name
     FROM items
     JOIN categories ON items.category_id = categories.id
     WHERE items.id = $1 AND items.active AND categories.active`,
    [id]
  );
  return result.rows[0] || null;
}

// The active variants of an item: what the customer actually picks and orders.
// label is already the text the customer sees (e.g. '1" slip x ½" thread').
export async function listVariantsForItem(itemId) {
  const result = await pool.query(
    `SELECT id, label
     FROM item_variants
     WHERE item_id = $1 AND active
     ORDER BY sort_order, label`,
    [itemId]
  );
  return result.rows;
}

// The shown stock lengths of an item (pipe: "100 ft roll", "300 ft roll").
// Every size of the item comes in each of them. Most items have none.
export async function listLengthsForItem(itemId) {
  const result = await pool.query(
    `SELECT id, label
     FROM item_lengths
     WHERE item_id = $1 AND active
     ORDER BY sort_order, label`,
    [itemId]
  );
  return result.rows;
}
