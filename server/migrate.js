// Applies each new .sql file in migrations/, then sets up the test data a new
// database needs (see test-data/): the sample catalog, if the catalog is still
// empty, and the admin account from ADMIN_USERNAME / ADMIN_PASSWORD in .env.
//   npm run migrate

import "dotenv/config";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import pool from "./db/connection.js";
import { loadTestCatalog } from "./test-data/load-catalog.js";
import { createFirstAdmin } from "./test-data/create-admin.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function migrate() {
  const client = await pool.connect();

  try {
    // Create a table to track which migrations have been applied
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id SERIAL PRIMARY KEY,
        filename VARCHAR(255) UNIQUE NOT NULL,
        applied_at TIMESTAMP DEFAULT NOW()
      );
    `);

    // Read all .sql files from the migrations folder
    const migrationsDir = path.join(__dirname, "migrations");
    const files = fs
      .readdirSync(migrationsDir)
      .filter((f) => f.endsWith(".sql"))
      .sort();

    // Check which migrations have already been applied
    const applied = await client.query("SELECT filename FROM schema_migrations");
    const appliedSet = new Set(applied.rows.map((r) => r.filename));

    for (const file of files) {
      if (appliedSet.has(file)) {
        console.log(`Skipping (already applied): ${file}`);
        continue;
      }

      console.log(`Applying migration: ${file}`);
      const sql = fs.readFileSync(path.join(migrationsDir, file), "utf-8");

      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query(
          "INSERT INTO schema_migrations (filename) VALUES ($1)",
          [file]
        );
        await client.query("COMMIT");
        console.log(`Applied: ${file}`);
      } catch (err) {
        await client.query("ROLLBACK");
        console.error(`Failed to apply ${file}:`, err.message);
        process.exit(1);
      }
    }

    console.log("All migrations applied.");

    // Test data, now that every table exists.
    try {
      console.log(await loadTestCatalog(client));
      console.log(await createFirstAdmin());
    } catch (err) {
      console.error("Could not set up the test data:", err.message);
      process.exitCode = 1;
    }
  } catch (err) {
    console.error("Could not run the migrations:", err.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

migrate();
