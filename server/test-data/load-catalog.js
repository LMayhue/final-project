// Test data: loads the sample catalog in catalog.sql, so a new database has
// something to browse. `npm run migrate` calls this after the migrations.
//
// It loads the catalog only into an empty one (no categories yet), so later
// migrate runs never touch a catalog someone has started editing: an item an
// admin renamed won't come back under its old name.
//
// catalog.sql runs in one transaction: if any statement fails, nothing is
// saved.

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SQL_FILE = path.join(__dirname, "catalog.sql");

// client: a connected pg client. Returns a message saying what it did.
export async function loadTestCatalog(client) {
  const existing = await client.query("SELECT EXISTS (SELECT 1 FROM categories) AS has_catalog");
  if (existing.rows[0].has_catalog) {
    return "Test catalog: skipped, the catalog already has categories.";
  }

  const sql = fs.readFileSync(SQL_FILE, "utf8");
  await client.query("BEGIN");
  try {
    // A query with no $1 parameters may hold several statements, so the
    // whole file can be sent at once.
    await client.query(sql);
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  }

  const counts = await client.query(
    `SELECT (SELECT COUNT(*) FROM categories)::INTEGER AS categories,
            (SELECT COUNT(*) FROM items)::INTEGER AS items,
            (SELECT COUNT(*) FROM item_variants)::INTEGER AS variants`
  );
  const { categories, items, variants } = counts.rows[0];
  return `Test catalog: loaded ${categories} categories, ${items} items and ${variants} sizes.`;
}
