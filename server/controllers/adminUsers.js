import express from "express";
import { requireAdmin } from "../middleware/auth.js";
import {
  ROLES,
  ACCOUNT_TYPES,
  listUsers,
  findUserForAdmin,
  findByUsername,
  createUserByAdmin,
  updateUserByAdmin,
  resetPassword,
  deactivateUser,
  reactivateUser,
  deleteUser,
} from "../models/users.js";
import { isActiveLanguage } from "../models/languages.js";
import { parseId } from "../utils/ids.js";
import { normalizePhone } from "../utils/phone.js";
import { isPasswordTooLong } from "../utils/passwords.js";

const router = express.Router();

// Account management is for admins only: employees and customers get 403,
// guests 401. No response ever includes a password hash.
router.use(requireAdmin);

// ---- Checks shared by creating and editing accounts ----
// Each returns { value } when the input is fine, or { error } with a message.

// Email is optional: missing, null or blank all mean "no email".
function checkEmail(input) {
  if (input === undefined || input === null) return { value: null };
  if (typeof input !== "string") return { error: "Email must be text." };
  return { value: input.trim() || null };
}

function checkPhone(input) {
  const phone = normalizePhone(input);
  return phone
    ? { value: phone }
    : { error: "Please enter a 10-digit US phone number." };
}

// Customers must have an account type; employees and admins never have one.
function checkAccountType(role, input) {
  if (role === "customer") {
    return ACCOUNT_TYPES.includes(input)
      ? { value: input }
      : {
          error: `Customer accounts need an account type: ${ACCOUNT_TYPES.join(", ")}.`,
        };
  }
  if (input !== undefined && input !== null) {
    return { error: "Only customer accounts have an account type." };
  }
  return { value: null };
}

// Language is optional: null means "No preference". Otherwise it must be the
// id of a language that isn't hidden.
async function checkLanguage(input) {
  if (input === undefined || input === null) return { value: null };
  const languageId = parseId(input);
  if (!languageId || !(await isActiveLanguage(languageId))) {
    return { error: "Please choose a language from the list." };
  }
  return { value: languageId };
}

// GET /api/admin/users?role=customer&active=true&q=smith
// Every account, sorted by username. All filters are optional:
//   role   - customer, employee or admin
//   active - true or false
//   q      - search text matched against username, email and phone
router.get("/", async (req, res) => {
  const role = req.query.role || null;
  if (role && !ROLES.includes(role)) {
    return res
      .status(400)
      .json({ error: `Role must be one of: ${ROLES.join(", ")}.` });
  }

  let active = null;
  if (req.query.active === "true") active = true;
  else if (req.query.active === "false") active = false;
  else if (req.query.active !== undefined && req.query.active !== "") {
    return res.status(400).json({ error: "Active must be true or false." });
  }

  const search = typeof req.query.q === "string" ? req.query.q.trim() || null : null;

  try {
    const users = await listUsers({ role, active, search });
    res.json({ users });
  } catch (err) {
    console.error("List users error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// GET /api/admin/users/:id
// One account, with its order count.
router.get("/:id", async (req, res) => {
  const userId = parseId(req.params.id);
  if (!userId) {
    return res.status(400).json({ error: "Invalid user id." });
  }

  try {
    const user = await findUserForAdmin(userId);
    if (!user) {
      return res.status(404).json({ error: "User not found." });
    }
    res.json({ user });
  } catch (err) {
    console.error("Get user error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// POST /api/admin/users
// Body: { username, password, phone, role, email?, account_type?, language_id? }
// Creates an account with any role. Usernames follow the registration rules
// (unique ignoring case, the typed capitalization kept) and can't be changed
// later. account_type is required for customers and not allowed for staff.
router.post("/", async (req, res) => {
  const username = typeof req.body.username === "string" ? req.body.username.trim() : "";
  const password = typeof req.body.password === "string" ? req.body.password : "";
  const role = req.body.role;

  if (!username || !password || !req.body.phone) {
    return res
      .status(400)
      .json({ error: "Username, phone number, and password are required." });
  }
  if (isPasswordTooLong(password)) {
    return res
      .status(400)
      .json({ error: "Password is too long (72 characters at most)." });
  }
  if (!ROLES.includes(role)) {
    return res
      .status(400)
      .json({ error: `Role must be one of: ${ROLES.join(", ")}.` });
  }

  const phone = checkPhone(req.body.phone);
  const email = checkEmail(req.body.email);
  const accountType = checkAccountType(role, req.body.account_type);
  const problem = phone.error || email.error || accountType.error;
  if (problem) {
    return res.status(400).json({ error: problem });
  }

  try {
    const language = await checkLanguage(req.body.language_id);
    if (language.error) {
      return res.status(400).json({ error: language.error });
    }
    if (await findByUsername(username)) {
      return res.status(400).json({ error: "Username is already taken." });
    }

    const user = await createUserByAdmin({
      username,
      email: email.value,
      phone: phone.value,
      password,
      role,
      accountType: accountType.value,
      languageId: language.value,
    });
    res.status(201).json({ user });
  } catch (err) {
    // 23505 = unique violation: someone took the username between our check and the insert.
    if (err.code === "23505") {
      return res.status(400).json({ error: "Username is already taken." });
    }
    console.error("Create user error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// PATCH /api/admin/users/:id
// Body: any of { email, phone, role, account_type, language_id }
// Changes only the fields that are sent. Rules:
// - Usernames never change; passwords and active status have their own routes.
// - An admin can't change their own role (so there's always at least one admin).
// - Customers must have an account type; changing an account to employee or
//   admin clears it, and changing one to customer needs an account_type.
router.patch("/:id", async (req, res) => {
  const userId = parseId(req.params.id);
  if (!userId) {
    return res.status(400).json({ error: "Invalid user id." });
  }

  const body = req.body;
  if ("username" in body) {
    return res.status(400).json({ error: "Usernames can't be changed." });
  }
  if ("password" in body) {
    return res
      .status(400)
      .json({ error: "Use the password reset to change a password." });
  }
  if ("active" in body) {
    return res
      .status(400)
      .json({ error: "Use deactivate or reactivate to change whether an account can log in." });
  }
  const editable = ["email", "phone", "role", "account_type", "language_id"];
  if (!editable.some((field) => field in body)) {
    return res.status(400).json({ error: "Nothing to change." });
  }

  try {
    const current = await findUserForAdmin(userId);
    if (!current) {
      return res.status(404).json({ error: "User not found." });
    }

    // Start from the account as it is, then apply each field that was sent.
    const role = "role" in body ? body.role : current.role;
    if (!ROLES.includes(role)) {
      return res
        .status(400)
        .json({ error: `Role must be one of: ${ROLES.join(", ")}.` });
    }
    if (userId === req.user.id && role !== current.role) {
      return res
        .status(400)
        .json({ error: "You can't change the role of your own account." });
    }

    // Keep a customer's current account type unless a new one is sent. For a
    // new staff role, checkAccountType turns "not sent" into null.
    let accountTypeInput;
    if ("account_type" in body) accountTypeInput = body.account_type;
    else if (role === "customer") accountTypeInput = current.account_type;
    const accountType = checkAccountType(role, accountTypeInput);

    const phone = "phone" in body ? checkPhone(body.phone) : { value: current.phone };
    const email = "email" in body ? checkEmail(body.email) : { value: current.email };
    const language =
      "language_id" in body
        ? await checkLanguage(body.language_id)
        : { value: current.language_id };

    const problem = accountType.error || phone.error || email.error || language.error;
    if (problem) {
      return res.status(400).json({ error: problem });
    }

    const user = await updateUserByAdmin(userId, {
      email: email.value,
      phone: phone.value,
      role,
      accountType: accountType.value,
      languageId: language.value,
    });
    res.json({ user });
  } catch (err) {
    console.error("Update user error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// POST /api/admin/users/:id/password
// Body: { password }
// Sets a new password the admin chose (for a customer who forgot theirs; the
// admin tells them the new one). The account is logged out on every device,
// so the new password is needed to get back in. Same password rules as
// registration: any characters, never trimmed, at most 72 bytes.
router.post("/:id/password", async (req, res) => {
  const userId = parseId(req.params.id);
  const password = typeof req.body.password === "string" ? req.body.password : "";

  if (!userId) {
    return res.status(400).json({ error: "Invalid user id." });
  }
  if (!password) {
    return res.status(400).json({ error: "A new password is required." });
  }
  if (isPasswordTooLong(password)) {
    return res
      .status(400)
      .json({ error: "Password is too long (72 characters at most)." });
  }

  try {
    const done = await resetPassword(userId, password);
    if (!done) {
      return res.status(404).json({ error: "User not found." });
    }
    res.json({ message: "Password reset. The account has been logged out everywhere." });
  } catch (err) {
    console.error("Reset password error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// POST /api/admin/users/:id/deactivate
// Body: { confirm: true }
// Stops an account from logging in and logs it out everywhere; its orders and
// other data stay. This needs a second confirmation: React sends
// confirm: true only after the admin clicks through a second "Are you sure?"
// step, and without it the server refuses. Admins can't deactivate themselves.
router.post("/:id/deactivate", async (req, res) => {
  const userId = parseId(req.params.id);
  if (!userId) {
    return res.status(400).json({ error: "Invalid user id." });
  }
  if (req.body.confirm !== true) {
    return res
      .status(400)
      .json({ error: "Please confirm that you want to deactivate this account." });
  }
  if (userId === req.user.id) {
    return res.status(400).json({ error: "You can't deactivate your own account." });
  }

  try {
    const current = await findUserForAdmin(userId);
    if (!current) {
      return res.status(404).json({ error: "User not found." });
    }
    if (!current.active) {
      return res.status(400).json({ error: "This account is already deactivated." });
    }

    const user = await deactivateUser(userId);
    res.json({ user });
  } catch (err) {
    console.error("Deactivate user error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// POST /api/admin/users/:id/reactivate
// Lets a deactivated account log in again. No confirmation needed, since it's
// easy to undo.
router.post("/:id/reactivate", async (req, res) => {
  const userId = parseId(req.params.id);
  if (!userId) {
    return res.status(400).json({ error: "Invalid user id." });
  }

  try {
    const current = await findUserForAdmin(userId);
    if (!current) {
      return res.status(404).json({ error: "User not found." });
    }
    if (current.active) {
      return res.status(400).json({ error: "This account is already active." });
    }

    const user = await reactivateUser(userId);
    res.json({ user });
  } catch (err) {
    console.error("Reactivate user error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// DELETE /api/admin/users/:id
// Body: { confirm: true }
// Deletes an account and all of its orders, cart and sessions. This can't be
// undone, so like deactivating it needs the second confirmation
// (confirm: true). Admins can't delete their own account.
// Returns how many orders were deleted with it.
router.delete("/:id", async (req, res) => {
  const userId = parseId(req.params.id);
  if (!userId) {
    return res.status(400).json({ error: "Invalid user id." });
  }
  if (req.body.confirm !== true) {
    return res
      .status(400)
      .json({ error: "Please confirm that you want to delete this account." });
  }
  if (userId === req.user.id) {
    return res.status(400).json({ error: "You can't delete your own account." });
  }

  try {
    const current = await findUserForAdmin(userId);
    if (!current) {
      return res.status(404).json({ error: "User not found." });
    }

    const deleted = await deleteUser(userId);
    if (!deleted) {
      // Someone else deleted it between our check and now.
      return res.status(404).json({ error: "User not found." });
    }
    res.json({
      message: `Deleted ${current.username} and ${current.order_count} order(s).`,
      deleted_orders: current.order_count,
    });
  } catch (err) {
    console.error("Delete user error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

export default router;
