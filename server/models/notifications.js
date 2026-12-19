import pool from "../db/connection.js";

// Database functions for in-site notifications (the notifications table,
// migrations 004 and 010). Each row belongs to one user, and links to the
// order or Expert Advice question it's about (or neither). read_at is NULL
// until the user has read it.

// Adds one notice for one user. Pass orderId or questionId (or neither).
export async function createNotification({ userId, message, orderId = null, questionId = null }) {
  await pool.query(
    `INSERT INTO notifications (user_id, message, order_id, question_id)
     VALUES ($1, $2, $3, $4)`,
    [userId, message, orderId, questionId]
  );
}

// Adds the same notice for every active employee and admin, except
// exceptUserId (the staff member who caused it, or null), each with their own
// read/unread state. Returns how many were added.
export async function notifyActiveStaff({ message, orderId, exceptUserId }) {
  const result = await pool.query(
    `INSERT INTO notifications (user_id, message, order_id)
     SELECT id, $1, $2 FROM users
     WHERE role IN ('employee', 'admin') AND active
       AND ($3::INTEGER IS NULL OR id <> $3)`,
    [message, orderId, exceptUserId]
  );
  return result.rowCount;
}

// A user's notices, newest first, at most `limit` of them. read is true once
// they've read it.
export async function listNotifications(userId, limit = 50) {
  const result = await pool.query(
    `SELECT id, message, order_id, question_id, created_at,
            read_at IS NOT NULL AS read
     FROM notifications
     WHERE user_id = $1
     ORDER BY created_at DESC, id DESC
     LIMIT $2`,
    [userId, limit]
  );
  return result.rows;
}

// How many of a user's notices are unread (the number on the name menu).
export async function countUnread(userId) {
  const result = await pool.query(
    "SELECT COUNT(*)::INTEGER AS unread FROM notifications WHERE user_id = $1 AND read_at IS NULL",
    [userId]
  );
  return result.rows[0].unread;
}

// Marks one of the user's own notices as read. Returns false if they have no
// such notice (someone else's notice counts as missing).
export async function markRead(notificationId, userId) {
  const result = await pool.query(
    `UPDATE notifications SET read_at = COALESCE(read_at, NOW())
     WHERE id = $1 AND user_id = $2`,
    [notificationId, userId]
  );
  return result.rowCount > 0;
}

// Marks all of a user's notices as read. Returns how many were unread.
export async function markAllRead(userId) {
  const result = await pool.query(
    "UPDATE notifications SET read_at = NOW() WHERE user_id = $1 AND read_at IS NULL",
    [userId]
  );
  return result.rowCount;
}
