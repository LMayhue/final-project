import pool from "../db/connection.js";

// The cart is saved in the database, one row per line, so it follows the user
// across devices. Every query here is limited to one user's rows.

// A user's cart lines, oldest first, with the item and variant names to show.
// A line with no custom_length is the size's stock_length (e.g. a "20 ft
// stick"); a line with one is pipe cut to that many feet.
// available is false when an admin has hidden the variant, its item or its
// category since it was added: the line stays in the cart, but it can't be
// ordered.
// custom_length is cast to INTEGER because lengths are whole feet (pg would
// otherwise return the NUMERIC column as a string like "12.00").
export async function listCart(userId) {
  const result = await pool.query(
    `SELECT cart_items.id,
            cart_items.variant_id,
            items.id AS item_id,
            items.name AS item_name,
            item_variants.label AS variant_label,
            item_variants.stock_length,
            cart_items.quantity,
            cart_items.custom_length::INTEGER AS custom_length,
            (categories.active AND items.active AND item_variants.active) AS available
     FROM cart_items
     JOIN item_variants ON cart_items.variant_id = item_variants.id
     JOIN items ON item_variants.item_id = items.id
     JOIN categories ON items.category_id = categories.id
     WHERE cart_items.user_id = $1
     ORDER BY cart_items.added_at, cart_items.id`,
    [userId]
  );
  return result.rows;
}

// The facts needed to check a variant before adding it to a cart, or null if
// the variant doesn't exist. available is false if it, its item or its
// category is hidden.
export async function findVariantForCart(variantId) {
  const result = await pool.query(
    `SELECT item_variants.id,
            item_variants.allows_custom_length,
            item_variants.stock_length,
            (categories.active AND items.active AND item_variants.active) AS available
     FROM item_variants
     JOIN items ON item_variants.item_id = items.id
     JOIN categories ON items.category_id = categories.id
     WHERE item_variants.id = $1`,
    [variantId]
  );
  return result.rows[0] || null;
}

// Adds a variant to a user's cart. If the cart already has a line for the same
// variant at the same custom length, that line's quantity goes up instead
// (the unique index cart_items_one_row_per_variant_idx from migration 003
// makes this an "upsert").
// The WHERE on the update stops a line from going over maxQuantity: in that
// case nothing is changed and this returns false. Otherwise it returns true.
export async function addToCart(userId, variantId, quantity, customLength, maxQuantity) {
  const result = await pool.query(
    `INSERT INTO cart_items (user_id, variant_id, quantity, custom_length)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id, variant_id, (COALESCE(custom_length, 0)))
     DO UPDATE SET quantity = cart_items.quantity + EXCLUDED.quantity
     WHERE cart_items.quantity + EXCLUDED.quantity <= $5
     RETURNING id`,
    [userId, variantId, quantity, customLength, maxQuantity]
  );
  return result.rows.length > 0;
}

// Sets the quantity of one cart line. user_id is part of the WHERE so a user can
// only change their own lines. Returns false if no such line belongs to them.
export async function setCartQuantity(userId, cartItemId, quantity) {
  const result = await pool.query(
    `UPDATE cart_items SET quantity = $3
     WHERE id = $1 AND user_id = $2
     RETURNING id`,
    [cartItemId, userId, quantity]
  );
  return result.rows.length > 0;
}

// Removes one cart line, only if it belongs to the user. Returns false if no
// such line belongs to them.
export async function removeCartItem(userId, cartItemId) {
  const result = await pool.query(
    "DELETE FROM cart_items WHERE id = $1 AND user_id = $2 RETURNING id",
    [cartItemId, userId]
  );
  return result.rows.length > 0;
}

// Removes every line from a user's cart.
export async function clearCart(userId) {
  await pool.query("DELETE FROM cart_items WHERE user_id = $1", [userId]);
}
