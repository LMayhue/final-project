import pool from "../db/connection.js";

// Order statuses as stored in the database (see migration 003).
// The React app turns these into labels like "In Progress".

// Turns a user's cart into a new order, all in one transaction: create the
// order, copy every cart line into order_items, then empty the cart. If any
// step fails, ROLLBACK undoes all of it, so a cart is never half-ordered.
//
// The cart rows are locked first (FOR UPDATE), so if the same user submits
// twice at once, the second request waits, then finds the cart empty.
//
// Returns { order } on success, or { problem: "empty" } / { problem: "unavailable" }
// when the cart can't be ordered (nothing is changed in that case).
export async function createOrderFromCart(userId, pickupDate, notes) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const cart = await client.query(
      `SELECT cart_items.id, (items.active AND item_variants.active) AS available
       FROM cart_items
       JOIN item_variants ON cart_items.variant_id = item_variants.id
       JOIN items ON item_variants.item_id = items.id
       WHERE cart_items.user_id = $1
       FOR UPDATE OF cart_items`,
      [userId]
    );
    if (cart.rows.length === 0) {
      await client.query("ROLLBACK");
      return { problem: "empty" };
    }
    if (cart.rows.some((line) => !line.available)) {
      await client.query("ROLLBACK");
      return { problem: "unavailable" };
    }

    const orderResult = await client.query(
      `INSERT INTO orders (user_id, pickup_date, notes)
       VALUES ($1, $2, $3)
       RETURNING id, status, pickup_date, notes, created_at`,
      [userId, pickupDate, notes]
    );
    const order = orderResult.rows[0];

    // Copy the cart into the order. Copies, not links: changing the cart or
    // the catalog later never changes a submitted order.
    const copied = await client.query(
      `INSERT INTO order_items (order_id, variant_id, quantity, custom_length)
       SELECT $1, variant_id, quantity, custom_length
       FROM cart_items
       WHERE user_id = $2
       ORDER BY added_at, id`,
      [order.id, userId]
    );

    await client.query("DELETE FROM cart_items WHERE user_id = $1", [userId]);
    await client.query("COMMIT");

    return { order: { ...order, line_count: copied.rowCount } };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    // Always give the connection back to the pool, even after an error.
    client.release();
  }
}
