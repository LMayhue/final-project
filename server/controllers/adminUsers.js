import express from "express";
import { requireAdmin } from "../middleware/auth.js";
import { ROLES, listUsers } from "../models/users.js";

const router = express.Router();

// Account management is for admins only: employees and customers get 403,
// guests 401. No response ever includes a password hash.
router.use(requireAdmin);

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

export default router;
