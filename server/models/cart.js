import pool from "../db/connection.js";

// The cart is saved in the database, one row per line, so it follows the user
// across devices. Every query here is limited to one user's rows.

// A user's cart lines, oldest first, with the item and variant names to show.
// available is false when an admin has hidden the variant or its item since it
// was added: the line stays in the cart, but it can't be ordered.
// custom_length is cast to INTEGER because lengths are whole feet (pg would
// otherwise return the NUMERIC column as a string like "12.00").
export async function listCart(userId) {
  const result = await pool.query(
    `SELECT cart_items.id,
            cart_items.variant_id,
            items.id AS item_id,
            items.name AS item_name,
            item_variants.label AS variant_label,
            cart_items.quantity,
            cart_items.custom_length::INTEGER AS custom_length,
            (items.active AND item_variants.active) AS available
     FROM cart_items
     JOIN item_variants ON cart_items.variant_id = item_variants.id
     JOIN items ON item_variants.item_id = items.id
     WHERE cart_items.user_id = $1
     ORDER BY cart_items.added_at, cart_items.id`,
    [userId]
  );
  return result.rows;
}
