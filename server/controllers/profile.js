import express from "express";
import { requireAuth } from "../middleware/auth.js";
import {
  findProfile,
  updateProfile,
  findByUsername,
  verifyPassword,
  resetPassword,
} from "../models/users.js";
import { checkEmail, checkPhone, checkLanguage } from "../utils/accountFields.js";
import { isPasswordTooLong } from "../utils/passwords.js";

const router = express.Router();

// Routes for the logged-in user's own account. They always act on req.user
// (from the session cookie), never on an id from the request, so nobody can
// reach someone else's account here.
router.use(requireAuth);

// GET /api/profile
// The logged-in user's own account, including their language.
router.get("/", async (req, res) => {
  try {
    const profile = await findProfile(req.user.id);
    res.json({ profile });
  } catch (err) {
    console.error("Get profile error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// PATCH /api/profile   (customers only)
// Body: any of { email, phone, language_id }
// Customers edit their own contact details and language; fields not sent stay
// as they are. Role and account type can only be changed by an admin, and
// employees' and admins' details are managed by an admin.
router.patch("/", async (req, res) => {
  if (req.user.role !== "customer") {
    return res.status(403).json({
      error: "Staff account details are managed by an admin.",
    });
  }

  const body = req.body;
  if ("role" in body || "account_type" in body) {
    return res.status(403).json({
      error: "Only an admin can change a role or account type.",
    });
  }
  if ("username" in body) {
    return res.status(400).json({ error: "Usernames can't be changed." });
  }
  if ("password" in body) {
    return res
      .status(400)
      .json({ error: "Use the change password form to change your password." });
  }
  if (!["email", "phone", "language_id"].some((field) => field in body)) {
    return res.status(400).json({ error: "Nothing to change." });
  }

  try {
    const current = await findProfile(req.user.id);

    // Start from the profile as it is, then apply each field that was sent.
    const email = "email" in body ? checkEmail(body.email) : { value: current.email };
    const phone = "phone" in body ? checkPhone(body.phone) : { value: current.phone };
    const language =
      "language_id" in body
        ? await checkLanguage(body.language_id)
        : { value: current.language_id };

    const problem = email.error || phone.error || language.error;
    if (problem) {
      return res.status(400).json({ error: problem });
    }

    const profile = await updateProfile(req.user.id, {
      email: email.value,
      phone: phone.value,
      languageId: language.value,
    });
    res.json({ profile });
  } catch (err) {
    console.error("Update profile error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// POST /api/profile/password   (any logged-in user)
// Body: { current_password, new_password }
// Changes your own password. The current password is checked first, so
// someone using a computer you left logged in can't lock you out.
// Afterwards the account is logged out everywhere, including this device,
// and must log in again with the new password.
// Passwords are never trimmed: spaces count as characters.
router.post("/password", async (req, res) => {
  const { current_password, new_password } = req.body;
  if (typeof current_password !== "string" || !current_password) {
    return res.status(400).json({ error: "Your current password is required." });
  }
  if (typeof new_password !== "string" || !new_password) {
    return res.status(400).json({ error: "A new password is required." });
  }
  if (isPasswordTooLong(new_password)) {
    return res
      .status(400)
      .json({ error: "Password is too long (72 characters at most)." });
  }

  try {
    // findByUsername returns the full row, including password_hash.
    const account = await findByUsername(req.user.username);
    if (!(await verifyPassword(current_password, account.password_hash))) {
      return res.status(400).json({ error: "Your current password is incorrect." });
    }

    // Saves the new hash and deletes every session of this account.
    await resetPassword(req.user.id, new_password);
    res.clearCookie("session_id");
    res.json({ message: "Password changed. Please log in again." });
  } catch (err) {
    console.error("Change password error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

export default router;
