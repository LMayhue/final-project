import { findSessionUser } from "../models/users.js";

// Middleware that loads the current user from the session cookie.
// If the session is valid, req.user is set to
// { id, username, email, phone, role, account_type }.
// If the session is missing, expired, or the account is deactivated,
// req.user is left undefined and the stale cookie is cleared.
// This middleware runs on every request so routes can check req.user.
export async function loadUser(req, res, next) {
  const sessionId = req.cookies.session_id;

  if (!sessionId) {
    return next();
  }

  try {
    const user = await findSessionUser(sessionId);
    if (user) {
      req.user = user;
    } else {
      res.clearCookie("session_id");
    }
  } catch (err) {
    console.error("Error loading session:", err);
  }

  next();
}

// Middleware that requires authentication.
// If req.user is not set, returns a 401 JSON response.
// Use this on routes that require a logged-in user.
export function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: "You must be logged in." });
  }
  next();
}

// "Staff" means employees and admins: they can see and process every order.
export function isStaff(user) {
  return Boolean(user) && (user.role === "employee" || user.role === "admin");
}

// Middleware for staff-only routes: 401 if not logged in, 403 if logged in
// but not an employee or admin.
export function requireStaff(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: "You must be logged in." });
  }
  if (!isStaff(req.user)) {
    return res.status(403).json({ error: "Only store staff can do that." });
  }
  next();
}

// Middleware for admin-only routes (/api/admin/...: accounts, languages, the
// catalog editor and board reports): 401 if not logged in, 403 if logged in
// but not an admin. Employees are staff but not admins.
export function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: "You must be logged in." });
  }
  if (req.user.role !== "admin") {
    return res.status(403).json({ error: "Only admins can do that." });
  }
  next();
}
