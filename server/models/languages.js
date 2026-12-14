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
