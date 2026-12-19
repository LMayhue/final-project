import pool from "../db/connection.js";
import { CART_LINE_AVAILABLE_SQL } from "./cart.js";

// Order statuses as stored in the database (see migration 003).
// The React app turns these into labels like "In Progress".
export const ORDER_STATUSES = [
  "submitted",
  "in_progress",
  "ready",
  "picked_up",
  "cancelled",
];

// The normal path an order takes, in order. Cancelled is not part of it: it has
// its own route and rules.
export const STATUS_FLOW = ["submitted", "in_progress", "ready", "picked_up"];

// How long a cancelled order is kept before it's deleted for good (by
// deleteExpiredCancelledOrders, which server/jobs/cancelledOrderCleanup.js
// runs every hour). It's a fixed piece of SQL, never anything from a request.
const CANCELLED_ORDER_LIFETIME = "INTERVAL '2 days'";

// The columns every order list shows. line_count is how many lines the order
// has. deletes_at is when a cancelled order will be deleted (NULL for any
// other order, since NULL + an interval is NULL).
const ORDER_SUMMARY_COLUMNS = `
  orders.id, orders.status, orders.pickup_date, orders.notes,
  orders.created_at, orders.updated_at, orders.cancelled_at,
  orders.cancelled_at + ${CANCELLED_ORDER_LIFETIME} AS deletes_at,
  (SELECT COUNT(*)::INTEGER FROM order_items WHERE order_items.order_id = orders.id) AS line_count`;

// One customer's own orders, newest first. status is optional: null means all.
// ($2::TEXT IS NULL OR ...) lets one query handle both "filtered" and "all".
export async function listOrdersForUser(userId, status) {
  const result = await pool.query(
    `SELECT ${ORDER_SUMMARY_COLUMNS}
     FROM orders
     WHERE orders.user_id = $1
       AND ($2::TEXT IS NULL OR orders.status = $2)
     ORDER BY orders.created_at DESC, orders.id DESC`,
    [userId, status]
  );
  return result.rows;
}

// Every order, for the staff queue: soonest pickup first, then oldest order
// first. Includes who placed it and how to reach them. customer_language is
// null for "No preference". statuses is an array of statuses to include, or
// null for all of them. pg sends a JavaScript array as a PostgreSQL array,
// and "= ANY($1)" is true when the status is any element of it.
export async function listAllOrders(statuses) {
  const result = await pool.query(
    `SELECT ${ORDER_SUMMARY_COLUMNS},
            users.username AS customer_username,
            users.phone AS customer_phone,
            languages.name AS customer_language
     FROM orders
     JOIN users ON orders.user_id = users.id
     LEFT JOIN languages ON users.language_id = languages.id
     WHERE ($1::TEXT[] IS NULL OR orders.status = ANY($1::TEXT[]))
     ORDER BY orders.pickup_date, orders.created_at, orders.id`,
    [statuses]
  );
  return result.rows;
}

// One order with who placed it (user_id, for the ownership check), their
// contact details, and who cancelled it, if anyone. null if it doesn't exist.
export async function findOrderById(orderId) {
  const result = await pool.query(
    `SELECT ${ORDER_SUMMARY_COLUMNS},
            orders.user_id,
            users.username AS customer_username,
            users.phone AS customer_phone,
            languages.name AS customer_language,
            canceller.username AS cancelled_by_username
     FROM orders
     JOIN users ON orders.user_id = users.id
     LEFT JOIN languages ON users.language_id = languages.id
     LEFT JOIN users AS canceller ON orders.cancelled_by = canceller.id
     WHERE orders.id = $1`,
    [orderId]
  );
  return result.rows[0] || null;
}

// Changes an order's status from fromStatus to toStatus. The "AND status = $2"
// means it only happens if the order is still in fromStatus: if someone else
// changed it in the meantime, nothing is updated and this returns null.
// Otherwise it returns the order's new id, status and updated_at.
export async function updateOrderStatus(orderId, fromStatus, toStatus) {
  const result = await pool.query(
    `UPDATE orders SET status = $3, updated_at = NOW()
     WHERE id = $1 AND status = $2
     RETURNING id, status, updated_at`,
    [orderId, fromStatus, toStatus]
  );
  return result.rows[0] || null;
}

// Cancels an order, recording when and by whom. Like updateOrderStatus, it only
// happens if the order is still in fromStatus; otherwise it returns null.
export async function cancelOrder(orderId, fromStatus, cancelledByUserId) {
  const result = await pool.query(
    `UPDATE orders
     SET status = 'cancelled', cancelled_at = NOW(), cancelled_by = $3, updated_at = NOW()
     WHERE id = $1 AND status = $2
     RETURNING id, status, cancelled_at, cancelled_at + ${CANCELLED_ORDER_LIFETIME} AS deletes_at,
               updated_at`,
    [orderId, fromStatus, cancelledByUserId]
  );
  return result.rows[0] || null;
}

// Deletes every cancelled order that was cancelled more than 2 days ago.
// Its order_items (and any notifications about it) go with it, through
// ON DELETE CASCADE. Returns the ids of the deleted orders.
export async function deleteExpiredCancelledOrders() {
  const result = await pool.query(
    `DELETE FROM orders
     WHERE status = 'cancelled'
       AND cancelled_at <= NOW() - ${CANCELLED_ORDER_LIFETIME}
     RETURNING id`
  );
  return result.rows.map((row) => row.id);
}

// The lines of an order, in the order they were added to the cart.
// A pipe line has length_label (its stock length, e.g. "100 ft roll") or
// custom_length (whole feet, cast for the same reason as in models/cart.js).
export async function listOrderItems(orderId) {
  const result = await pool.query(
    `SELECT order_items.id,
            order_items.variant_id,
            items.name AS item_name,
            item_variants.label AS variant_label,
            item_lengths.label AS length_label,
            order_items.quantity,
            order_items.custom_length::INTEGER AS custom_length
     FROM order_items
     JOIN item_variants ON order_items.variant_id = item_variants.id
     JOIN items ON item_variants.item_id = items.id
     LEFT JOIN item_lengths ON order_items.length_id = item_lengths.id
     WHERE order_items.order_id = $1
     ORDER BY order_items.id`,
    [orderId]
  );
  return result.rows;
}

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
      `SELECT cart_items.id,
              ${CART_LINE_AVAILABLE_SQL} AS available
       FROM cart_items
       JOIN item_variants ON cart_items.variant_id = item_variants.id
       JOIN items ON item_variants.item_id = items.id
       JOIN categories ON items.category_id = categories.id
       LEFT JOIN item_lengths ON cart_items.length_id = item_lengths.id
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
      `INSERT INTO order_items (order_id, variant_id, quantity, length_id, custom_length)
       SELECT $1, variant_id, quantity, length_id, custom_length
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
