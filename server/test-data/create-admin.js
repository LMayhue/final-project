// Test data (optional): creates the first admin account, so someone can log in
// and manage accounts. A fresh database has no admin, and only an admin can
// make one, so this breaks that loop.
//
// Run after `npm run migrate`:
//   npm run create-first-admin
// (the same as `node server/test-data/create-admin.js` from the project folder)
//
// The username and password come from ADMIN_USERNAME and ADMIN_PASSWORD in
// .env. The password is hashed with bcrypt like every other password; a
// plain .sql file can't do that, which is why this is a script.
// Safe to run more than once: if the username already exists, nothing changes.

// Load .env first: models/users.js needs DATABASE_URL as soon as it's imported.
import "dotenv/config";
import pool from "../db/connection.js";
import { findByUsername, createUserByAdmin } from "../models/users.js";
import { isPasswordTooLong } from "../utils/passwords.js";

// Every account needs a phone number. This is a placeholder; the admin can
// change it after logging in.
const ADMIN_PHONE = "5555550100";

async function main() {
  const username = (process.env.ADMIN_USERNAME || "").trim();
  const password = process.env.ADMIN_PASSWORD || "";

  if (!username || !password) {
    console.error("Set ADMIN_USERNAME and ADMIN_PASSWORD in .env first (see .env.example).");
    process.exitCode = 1;
    return;
  }
  if (isPasswordTooLong(password)) {
    console.error("ADMIN_PASSWORD is too long (72 characters at most).");
    process.exitCode = 1;
    return;
  }

  if (await findByUsername(username)) {
    console.log(`An account named "${username}" already exists. Nothing changed.`);
    return;
  }

  const user = await createUserByAdmin({
    username,
    email: null,
    phone: ADMIN_PHONE,
    password,
    role: "admin",
    accountType: null,
    languageId: null,
  });
  console.log(`Created admin account "${user.username}" (id ${user.id}).`);
}

try {
  await main();
} catch (err) {
  console.error("Could not create the admin account:", err.message);
  process.exitCode = 1;
} finally {
  // Close the database connections so the script can exit.
  await pool.end();
}
