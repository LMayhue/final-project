import express from "express";
import {
  createCustomer,
  findByUsername,
  verifyPassword,
  createSession,
  deleteSession,
} from "../models/users.js";
import { normalizePhone } from "../utils/phone.js";
import { isPasswordTooLong } from "../utils/passwords.js";
import { checkEmail } from "../utils/accountFields.js";

const router = express.Router();

// True for a string, or for a field that wasn't sent (the "required" checks
// catch that case with their own message). False for numbers, objects, etc.
function isTextOrMissing(value) {
  return value === undefined || value === null || typeof value === "string";
}

// Session cookie settings. maxAge matches the default for sessions.expires_at
// (24 hours, set in migration 007), so the cookie and the session end together.
// httpOnly: JavaScript in the page can't read the cookie.
// sameSite "lax": the cookie isn't sent on requests other sites start (basic CSRF protection).
const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax",
  maxAge: 1000 * 60 * 60 * 24, // 24 hours, in milliseconds
};

// Only these fields are ever sent to the browser.
function publicUser(user) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    phone: user.phone,
    role: user.role,
    account_type: user.account_type,
  };
}

// Starts a session for the user and sets the session cookie.
async function logIn(res, userId) {
  const sessionId = await createSession(userId);
  res.cookie("session_id", sessionId, SESSION_COOKIE_OPTIONS);
}

// POST /api/auth/register
// Creates a customer account with a 'personal' account type and logs it in.
// Role and account type are always set by the server, never the request; only an
// admin can change the account type to 'business' or 'city'.
// Usernames are unique ignoring case; emails are optional and may be shared.
// Passwords are case-sensitive, may contain any characters, and are never trimmed.
router.post("/register", async (req, res) => {
  // Check the types first: calling .trim() on a number would throw, and a
  // throw in an async route crashes the whole server in Express 4.
  if (!isTextOrMissing(req.body.username)) {
    return res.status(400).json({ error: "Username must be text." });
  }
  const email = checkEmail(req.body.email); // optional
  if (email.error) {
    return res.status(400).json({ error: email.error });
  }

  const username = (req.body.username || "").trim();
  const password = typeof req.body.password === "string" ? req.body.password : "";
  const phoneInput = req.body.phone || "";

  if (!username || !password || !phoneInput) {
    return res
      .status(400)
      .json({ error: "Username, phone number, and password are required." });
  }

  if (isPasswordTooLong(password)) {
    return res
      .status(400)
      .json({ error: "Password is too long (72 characters at most)." });
  }

  const phone = normalizePhone(phoneInput);
  if (!phone) {
    return res
      .status(400)
      .json({ error: "Please enter a 10-digit US phone number." });
  }

  try {
    if (await findByUsername(username)) {
      return res.status(400).json({ error: "Username is already taken." });
    }

    const user = await createCustomer({ username, email: email.value, phone, password });
    await logIn(res, user.id);

    res.status(201).json({ user: publicUser(user) });
  } catch (err) {
    // 23505 = unique violation: someone took the username between our check and the insert.
    if (err.code === "23505") {
      return res.status(400).json({ error: "Username is already taken." });
    }
    console.error("Registration error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// POST /api/auth/login
// Logs in a user by verifying credentials and setting a session cookie.
router.post("/login", async (req, res) => {
  if (!isTextOrMissing(req.body.username)) {
    return res.status(400).json({ error: "Username must be text." });
  }
  const username = (req.body.username || "").trim();
  const password = typeof req.body.password === "string" ? req.body.password : "";

  if (!username || !password) {
    return res
      .status(400)
      .json({ error: "Username and password are required." });
  }

  try {
    const user = await findByUsername(username);
    // Over-long passwords are never valid (registration rejects them), and checking
    // them would let bcrypt match on just the first 72 bytes.
    const valid =
      user &&
      !isPasswordTooLong(password) &&
      (await verifyPassword(password, user.password_hash));
    if (!valid) {
      return res.status(401).json({ error: "Invalid username or password." });
    }

    // Checked after the password, so this message never reveals that an account exists.
    if (!user.active) {
      return res.status(403).json({
        error: "This account has been deactivated. Please contact the store.",
      });
    }

    await logIn(res, user.id);
    res.json({ user: publicUser(user) });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// POST /api/auth/logout
// Ends the session if there is one and clears the cookie. This doesn't require
// a valid login, so an expired session can still be logged out cleanly.
router.post("/logout", async (req, res) => {
  try {
    const sessionId = req.cookies.session_id;
    if (sessionId) {
      await deleteSession(sessionId);
    }
    res.clearCookie("session_id");
    res.json({ message: "Logged out." });
  } catch (err) {
    console.error("Logout error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// GET /api/auth/me
// Returns the currently logged-in user (including role), or null if not logged in.
router.get("/me", (req, res) => {
  res.json({ user: req.user || null });
});

export default router;
