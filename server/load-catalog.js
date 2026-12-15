// Test data (optional): loads the sample catalog in test-data/catalog.sql
// into the database in DATABASE_URL (from .env), so there's something to
// browse. It lives next to migrate.js because it works the same way: it runs
// a .sql file against the database.
//
// Run after `npm run migrate`:
//   npm run load-test-data
// (the same as `node server/load-catalog.js` from the project folder)
//
// It runs catalog.sql in one transaction: if any statement fails, nothing is
// saved. Safe to run more than once: catalog.sql skips rows that already exist.

// Load .env first: db/connection.js needs DATABASE_URL as soon as it's imported.
import "dotenv/config";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import pool from "./db/connection.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SQL_FILE = path.join(__dirname, "test-data", "catalog.sql");

async function main() {
  const sql = fs.readFileSync(SQL_FILE, "utf8");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // A query with no $1 parameters may hold several statements, so the
    // whole file can be sent at once.
    await client.query(sql);
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }

  const counts = await pool.query(
    `SELECT (SELECT COUNT(*) FROM categories)::INTEGER AS categories,
            (SELECT COUNT(*) FROM items)::INTEGER AS items,
            (SELECT COUNT(*) FROM item_variants)::INTEGER AS variants`
  );
  const { categories, items, variants } = counts.rows[0];
  console.log(
    `Test catalog loaded. The database now has ${categories} categories, ${items} items and ${variants} variants.`
  );
}

try {
  await main();
} catch (err) {
  console.error("Could not load the test catalog:", err.message);
  console.error("Did you run `npm run migrate` first?");
  process.exitCode = 1;
} finally {
  // Close the database connections so the script can exit.
  await pool.end();
}
