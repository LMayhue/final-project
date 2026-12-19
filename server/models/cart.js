import pool from "../db/connection.js";

// The cart is saved in the database, one row per line, so it follows the user
// across devices. Every query here is limited to one user's rows.

// Whether a cart line can still be ordered, as SQL. Used by listCart and by
// createOrderFromCart (models/orders.js), so both judge a line the same way.
// It needs cart_items joined to item_variants, items and categories, and
// LEFT JOINed to item_lengths on cart_items.length_id. A line is unavailable
// when an admin has, since it was added:
//   - hidden its size, item or category
//   - hidden the stock length it was picked at
//   - turned off cut to length, for a cut line
//   - given the item lengths (or cut to length), for a line that has neither:
//     the customer now has to pick a length
// The line stays in the cart, but the order is refused until it's removed.
export const CART_LINE_AVAILABLE_SQL = `(
  categories.active AND items.active AND item_variants.active
  AND (cart_items.length_id IS NULL OR item_lengths.active)
  AND (cart_items.custom_length IS NULL OR items.allows_custom_length)
  AND (cart_items.length_id IS NOT NULL
       OR cart_items.custom_length IS NOT NULL
       OR NOT (items.allows_custom_length
               OR EXISTS (SELECT 1 FROM item_lengths AS shown
                          WHERE shown.item_id = items.id AND shown.active)))
)`;

// A user's cart lines, oldest first, with the item, size and length to show.
// A pipe line has length_label (the stock length it was picked at, e.g. a
// "100 ft roll") or custom_length (cut to that many feet); other lines have
// neither. available: see CART_LINE_AVAILABLE_SQL.
// custom_length is cast to INTEGER because lengths are whole feet (pg would
// otherwise return the NUMERIC column as a string like "12.00").
export async function listCart(userId) {
  const result = await pool.query(
    `SELECT cart_items.id,
            cart_items.variant_id,
            items.id AS item_id,
            items.name AS item_name,
            item_variants.label AS variant_label,
            cart_items.length_id,
            item_lengths.label AS length_label,
            cart_items.quantity,
            cart_items.custom_length::INTEGER AS custom_length,
            ${CART_LINE_AVAILABLE_SQL} AS available
     FROM cart_items
     JOIN item_variants ON cart_items.variant_id = item_variants.id
     JOIN items ON item_variants.item_id = items.id
     JOIN categories ON items.category_id = categories.id
     LEFT JOIN item_lengths ON cart_items.length_id = item_lengths.id
     WHERE cart_items.user_id = $1
     ORDER BY cart_items.added_at, cart_items.id`,
    [userId]
  );
  return result.rows;
}

// The facts needed to check a variant before adding it to a cart, or null if
// the variant doesn't exist. available is false if it, its item or its
// category is hidden. has_lengths: its item has a shown stock length.
export async function findVariantForCart(variantId) {
  const result = await pool.query(
    `SELECT item_variants.id,
            item_variants.item_id,
            items.allows_custom_length,
            EXISTS (SELECT 1 FROM item_lengths
                    WHERE item_lengths.item_id = items.id AND item_lengths.active) AS has_lengths,
            (categories.active AND items.active AND item_variants.active) AS available
     FROM item_variants
     JOIN items ON item_variants.item_id = items.id
     JOIN categories ON items.category_id = categories.id
     WHERE item_variants.id = $1`,
    [variantId]
  );
  return result.rows[0] || null;
}

// A stock length, to check it belongs to the size's item and is shown, or
// null if it doesn't exist.
export async function findLengthForCart(lengthId) {
  const result = await pool.query(
    "SELECT id, item_id, active FROM item_lengths WHERE id = $1",
    [lengthId]
  );
  return result.rows[0] || null;
}

// Adds a variant to a user's cart, at a stock length (lengthId), cut to a
// length (customLength), or neither. If the cart already has a line for the
// same variant at the same length, that line's quantity goes up instead (the
// unique index cart_items_one_row_per_variant_idx from migration 012 makes
// this an "upsert").
// The WHERE on the update stops a line from going over maxQuantity: in that
// case nothing is changed and this returns false. Otherwise it returns true.
export async function addToCart(userId, variantId, quantity, lengthId, customLength, maxQuantity) {
  const result = await pool.query(
    `INSERT INTO cart_items (user_id, variant_id, quantity, length_id, custom_length)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (user_id, variant_id, (COALESCE(length_id, 0)), (COALESCE(custom_length, 0)))
     DO UPDATE SET quantity = cart_items.quantity + EXCLUDED.quantity
     WHERE cart_items.quantity + EXCLUDED.quantity <= $6
     RETURNING id`,
    [userId, variantId, quantity, lengthId, customLength, maxQuantity]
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
