import pool from "../db/connection.js";

// The languages a customer can choose, in display order. Hidden languages
// (active = false) are left out. "No preference" is not a row: it is stored
// as users.language_id = NULL.
export async function listActiveLanguages() {
  const result = await pool.query(
    "SELECT id, name FROM languages WHERE active ORDER BY sort_order, name"
  );
  return result.rows;
}

// True if languageId is a language that can be chosen (exists and isn't hidden).
export async function isActiveLanguage(languageId) {
  const result = await pool.query(
    "SELECT 1 FROM languages WHERE id = $1 AND active",
    [languageId]
  );
  return result.rows.length > 0;
}

// ---------- Admin: managing the language list ----------

// The columns the admin Languages page shows. account_count is how many
// accounts have chosen the language.
const ADMIN_COLUMNS = `
  languages.id, languages.name, languages.active, languages.sort_order,
  (SELECT COUNT(*)::INTEGER FROM users WHERE users.language_id = languages.id) AS account_count`;

// Every language, hidden ones included, in display order.
export async function listAllLanguages() {
  const result = await pool.query(
    `SELECT ${ADMIN_COLUMNS} FROM languages ORDER BY sort_order, name, id`
  );
  return result.rows;
}

// One language as admins see it, or null if there's no such language.
export async function findLanguage(languageId) {
  const result = await pool.query(
    `SELECT ${ADMIN_COLUMNS} FROM languages WHERE id = $1`,
    [languageId]
  );
  return result.rows[0] || null;
}

// True if another language already has this name, ignoring case. exceptId
// leaves one language out (the one being renamed), or null for none.
export async function languageNameTaken(name, exceptId) {
  const result = await pool.query(
    `SELECT 1 FROM languages
     WHERE LOWER(name) = LOWER($1) AND ($2::INTEGER IS NULL OR id <> $2)`,
    [name, exceptId]
  );
  return result.rows.length > 0;
}

// Adds a language at the bottom of the list (shown in menus right away).
// Returns its id.
export async function createLanguage(name) {
  const result = await pool.query(
    `INSERT INTO languages (name, sort_order)
     VALUES ($1, (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM languages))
     RETURNING id`,
    [name]
  );
  return result.rows[0].id;
}

// Renames a language. Accounts that chose it show the new name.
export async function renameLanguage(languageId, name) {
  await pool.query("UPDATE languages SET name = $2 WHERE id = $1", [languageId, name]);
}

// Hides a language from the menus (active = false) or shows it again. Accounts
// that already chose it keep it either way.
export async function setLanguageActive(languageId, active) {
  await pool.query("UPDATE languages SET active = $2 WHERE id = $1", [languageId, active]);
}

// Moves a language one place up or down the list ("up" or "down"). Returns
// false if it's already at that end. In one transaction, it puts the
// languages in their current order, swaps this one with its neighbour, and
// numbers them 1, 2, 3... again, so sort_order never has ties or gaps.
// FOR UPDATE locks the rows, so two admins moving at once take turns.
export async function moveLanguage(languageId, direction) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(
      "SELECT id FROM languages ORDER BY sort_order, name, id FOR UPDATE"
    );
    const ids = result.rows.map((row) => row.id);

    const from = ids.indexOf(languageId);
    const to = direction === "up" ? from - 1 : from + 1;
    if (to < 0 || to >= ids.length) {
      await client.query("ROLLBACK");
      return false;
    }
    [ids[from], ids[to]] = [ids[to], ids[from]]; // swap the two

    for (let i = 0; i < ids.length; i++) {
      await client.query("UPDATE languages SET sort_order = $2 WHERE id = $1", [ids[i], i + 1]);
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
