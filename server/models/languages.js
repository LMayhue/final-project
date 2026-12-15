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
