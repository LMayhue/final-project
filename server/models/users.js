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

// Creates a login session with a random ID. expires_at defaults to 24 hours
// from now in the database (see migration 007).
// It also deletes every session that has already expired (anyone's): they
// can never be used again, and without this the table only ever grows.
// Logging in is a good moment for this cleanup, since it happens often but
// not on every request.
export async function createSession(userId) {
  await pool.query("DELETE FROM sessions WHERE expires_at <= NOW()");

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

// ---- A user's own profile ----

// The logged-in user's own account details, with their language's name
// (null for "No preference"). Never includes password_hash.
export async function findProfile(userId) {
  const result = await pool.query(
    `SELECT users.id, users.username, users.email, users.phone, users.role,
            users.account_type, users.language_id, languages.name AS language,
            users.created_at
     FROM users
     LEFT JOIN languages ON users.language_id = languages.id
     WHERE users.id = $1`,
    [userId]
  );
  return result.rows[0] || null;
}

// Saves a customer's edits to their own profile. Only email, phone and
// language can be written here: role and account_type are not in this query
// at all, so profile editing can never change them. The controller works out
// the full new values. Returns the updated profile.
export async function updateProfile(userId, { email, phone, languageId }) {
  await pool.query(
    "UPDATE users SET email = $2, phone = $3, language_id = $4 WHERE id = $1",
    [userId, email, phone, languageId]
  );
  return findProfile(userId);
}

// ---- Admin account management ----

export const ROLES = ["customer", "employee", "admin"];
export const ACCOUNT_TYPES = ["personal", "business", "city"];

// What admins see for each account (never password_hash). language is the
// language's name, or null for "No preference". order_count is every order the
// account has placed, including cancelled ones.
const ADMIN_COLUMNS = `
  users.id, users.username, users.email, users.phone, users.role,
  users.account_type, users.language_id, languages.name AS language,
  users.active, users.created_at,
  (SELECT COUNT(*)::INTEGER FROM orders WHERE orders.user_id = users.id) AS order_count`;

// Every account, sorted by username (ignoring case). Each filter is optional
// (null means "don't filter"):
//   role   - only this role
//   active - true or false
//   search - text found in the username or email (ignoring case), or digits
//            found in the phone number
export async function listUsers({ role, active, search }) {
  const result = await pool.query(
    `SELECT ${ADMIN_COLUMNS}
     FROM users
     LEFT JOIN languages ON users.language_id = languages.id
     WHERE ($1::TEXT IS NULL OR users.role = $1)
       AND ($2::BOOLEAN IS NULL OR users.active = $2)
       AND ($3::TEXT IS NULL
            OR users.username ILIKE '%' || $3 || '%'
            OR users.email ILIKE '%' || $3 || '%'
            -- Compare digits only, so "555-1234" finds "5551234". NULLIF makes a
            -- search with no digits match no phone, instead of every phone.
            OR users.phone LIKE '%' || NULLIF(regexp_replace($3, '[^0-9]', '', 'g'), '') || '%')
     ORDER BY LOWER(users.username)`,
    [role, active, search]
  );
  return result.rows;
}

// Creates an account with any role, for an admin. Unlike createCustomer (used
// by self-registration), the role, account type and language come from the
// admin. The controller has already checked them. Returns the new account as
// admins see it.
export async function createUserByAdmin({
  username,
  email,
  phone,
  password,
  role,
  accountType,
  languageId,
}) {
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const result = await pool.query(
    `INSERT INTO users (username, email, phone, password_hash, role, account_type, language_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id`,
    [username, email, phone, passwordHash, role, accountType, languageId]
  );
  return findUserForAdmin(result.rows[0].id);
}

// Saves an admin's edits to an account. The controller works out the full new
// values (changed fields from the request, the rest kept from the current
// account), so this always writes all five. Username, password and active are
// never changed here. Returns the updated account as admins see it.
export async function updateUserByAdmin(
  userId,
  { email, phone, role, accountType, languageId }
) {
  await pool.query(
    `UPDATE users
     SET email = $2, phone = $3, role = $4, account_type = $5, language_id = $6
     WHERE id = $1`,
    [userId, email, phone, role, accountType, languageId]
  );
  return findUserForAdmin(userId);
}

// Sets a new password for an account and logs it out everywhere (deletes all
// its sessions), in one transaction so both happen or neither does.
// Returns false if there's no such account.
export async function resetPassword(userId, password) {
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const updated = await client.query(
      "UPDATE users SET password_hash = $2 WHERE id = $1",
      [userId, passwordHash]
    );
    if (updated.rowCount === 0) {
      await client.query("ROLLBACK");
      return false;
    }
    await client.query("DELETE FROM sessions WHERE user_id = $1", [userId]);
    await client.query("COMMIT");
    return true;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

// Deactivates an account: it can't log in, and all its data (orders, cart)
// stays. Its sessions are deleted in the same transaction, so it's logged out
// everywhere right away.
export async function deactivateUser(userId) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("UPDATE users SET active = FALSE WHERE id = $1", [userId]);
    await client.query("DELETE FROM sessions WHERE user_id = $1", [userId]);
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
  return findUserForAdmin(userId);
}

// Lets a deactivated account log in again.
export async function reactivateUser(userId) {
  await pool.query("UPDATE users SET active = TRUE WHERE id = $1", [userId]);
  return findUserForAdmin(userId);
}

// Deletes an account for good. The foreign keys from the migrations do the
// rest: ON DELETE CASCADE removes its orders (and their order_items), cart,
// sessions, notifications, and its Expert Advice questions, answers, upvotes
// and reports. Orders it cancelled for other people keep their row with
// cancelled_by set to NULL, and so do posts it removed (removed_by).
// Returns false if there's no such account.
export async function deleteUser(userId) {
  const result = await pool.query("DELETE FROM users WHERE id = $1", [userId]);
  return result.rowCount > 0;
}

// One account as admins see it, or null if there's no such account.
export async function findUserForAdmin(userId) {
  const result = await pool.query(
    `SELECT ${ADMIN_COLUMNS}
     FROM users
     LEFT JOIN languages ON users.language_id = languages.id
     WHERE users.id = $1`,
    [userId]
  );
  return result.rows[0] || null;
}
