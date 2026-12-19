// Test data: creates the first admin account, so someone can log in and
// manage accounts. A fresh database has no admin, and only an admin can make
// one, so this breaks that loop. `npm run migrate` calls this after the
// migrations.
//
// The username and password come from ADMIN_USERNAME and ADMIN_PASSWORD in
// .env. The password is hashed with bcrypt like every other password; a
// plain .sql file can't do that, which is why this is JavaScript.
// If the username already exists, nothing changes.

import { findByUsername, createUserByAdmin } from "../models/users.js";
import { isPasswordTooLong } from "../utils/passwords.js";

// Every account needs a phone number. This is a placeholder; the admin can
// change it after logging in.
const ADMIN_PHONE = "5555550100";

// Returns a message saying what it did. Missing or bad settings in .env are
// reported, not thrown, so migrate still finishes.
export async function createFirstAdmin() {
  const username = (process.env.ADMIN_USERNAME || "").trim();
  const password = process.env.ADMIN_PASSWORD || "";

  if (!username || !password) {
    return "Admin account: skipped, set ADMIN_USERNAME and ADMIN_PASSWORD in .env to create one (see .env.example).";
  }
  if (isPasswordTooLong(password)) {
    return "Admin account: skipped, ADMIN_PASSWORD is longer than 72 bytes.";
  }
  if (await findByUsername(username)) {
    return `Admin account: skipped, an account named "${username}" already exists.`;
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
  return `Admin account: created "${user.username}" (log in with ADMIN_PASSWORD from .env).`;
}
