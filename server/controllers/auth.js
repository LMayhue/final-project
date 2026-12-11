import express from "express";
import {
  createUser,
  findByUsername,
  findByEmail,
  verifyPassword,
  createSession,
  deleteSession,
} from "../models/users.js";
import { normalizePhone } from "../utils/phone.js";

const router = express.Router();

// Session cookie settings. maxAge matches sessions.expires_at (7 days).
// httpOnly: JavaScript in the page can't read the cookie.
// sameSite "lax": the cookie isn't sent on requests other sites start (basic CSRF protection).
const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax",
  maxAge: 1000 * 60 * 60 * 24 * 7, // 7 days
};

// Only these fields are ever sent to the browser.
function publicUser(user) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    phone: user.phone,
    role: user.role,
  };
}

// Starts a session for the user and sets the session cookie.
async function logIn(res, userId) {
  const sessionId = await createSession(userId);
  res.cookie("session_id", sessionId, SESSION_COOKIE_OPTIONS);
}

// POST /api/auth/register
// Creates a guest account and logs it in. Guests can browse but not order;
// an admin upgrades them to customer after the store verifies them.
// The role always comes from the database default ('guest'), never the request.
router.post("/register", async (req, res) => {
  const username = (req.body.username || "").trim();
  const password = req.body.password || "";
  const email = (req.body.email || "").trim() || null; // optional
  const phoneInput = req.body.phone || "";

  if (!username || !password || !phoneInput) {
    return res
      .status(400)
      .json({ error: "Username, phone number, and password are required." });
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

    if (email && (await findByEmail(email))) {
      return res.status(400).json({ error: "Email is already registered." });
    }

    const user = await createUser({ username, email, phone, password });
    await logIn(res, user.id);

    res.status(201).json({ user: publicUser(user) });
  } catch (err) {
    // 23505 = unique violation: someone took the username/email between our check and the insert.
    if (err.code === "23505") {
      return res
        .status(400)
        .json({ error: "That username or email is already in use." });
    }
    console.error("Registration error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// POST /api/auth/login
// Logs in a user by verifying credentials and setting a session cookie.
router.post("/login", async (req, res) => {
  const username = (req.body.username || "").trim();
  const password = req.body.password || "";

  if (!username || !password) {
    return res
      .status(400)
      .json({ error: "Username and password are required." });
  }

  try {
    const user = await findByUsername(username);
    const valid = user && (await verifyPassword(password, user.password_hash));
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
