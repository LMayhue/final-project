import pool from "../db/connection.js";
import bcrypt from "bcrypt";
import crypto from "crypto";

const SALT_ROUNDS = 10;

// The columns that are safe to send to the browser (never password_hash).
const PUBLIC_COLUMNS =
  "users.id, users.username, users.email, users.phone, users.role, users.account_type";

// Creates a self-registered account: always a 'customer' with a 'personal'
// account type. Role and account type are written here, never taken from the
// request, so sign-ups can't make themselves staff or a business/city account.
// Only an admin can change the account type later.
export async function createCustomer({ username, email, phone, password }) {
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const result = await pool.query(
    `INSERT INTO users (username, email, phone, password_hash, role, account_type)
     VALUES ($1, $2, $3, $4, 'customer', 'personal')
     RETURNING ${PUBLIC_COLUMNS}`,
    [username, email, phone, passwordHash]
  );
  return result.rows[0];
}

// Returns the full row, including password_hash and active, for login checks.
// Usernames are matched ignoring case: "LOGAN" finds "Logan".
export async function findByUsername(username) {
  const result = await pool.query(
    "SELECT * FROM users WHERE LOWER(username) = LOWER($1)",
    [username]
  );
  return result.rows[0] || null;
}

// Emails aren't unique, so this returns every account using the email (ignoring case).
export async function findByEmail(email) {
  const result = await pool.query(
    `SELECT ${PUBLIC_COLUMNS} FROM users WHERE LOWER(email) = LOWER($1) ORDER BY id`,
    [email]
  );
  return result.rows;
}

export async function findById(id) {
  const result = await pool.query(
    `SELECT ${PUBLIC_COLUMNS} FROM users WHERE id = $1`,
    [id]
  );
  return result.rows[0] || null;
}

export async function verifyPassword(password, passwordHash) {
  return bcrypt.compare(password, passwordHash);
}

// Creates a login session with a random ID. expires_at defaults to 7 days
// from now in the database (see migration 001).
export async function createSession(userId) {
  const sessionId = crypto.randomBytes(32).toString("hex");
  await pool.query(
    "INSERT INTO sessions (session_id, user_id) VALUES ($1, $2)",
    [sessionId, userId]
  );
  return sessionId;
}

// Returns the logged-in user for a session ID, or null if the session doesn't
// exist, has expired, or belongs to a deactivated account.
export async function findSessionUser(sessionId) {
  const result = await pool.query(
    `SELECT ${PUBLIC_COLUMNS}
     FROM sessions
     JOIN users ON sessions.user_id = users.id
     WHERE sessions.session_id = $1
       AND sessions.expires_at > NOW()
       AND users.active`,
    [sessionId]
  );
  return result.rows[0] || null;
}

export async function deleteSession(sessionId) {
  await pool.query("DELETE FROM sessions WHERE session_id = $1", [sessionId]);
}
