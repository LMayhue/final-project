import express from "express";
import { requireAuth } from "../middleware/auth.js";
import { findProfile } from "../models/users.js";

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

export default router;
