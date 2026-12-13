import express from "express";
import { requireAuth } from "../middleware/auth.js";
import { listCart } from "../models/cart.js";

const router = express.Router();

// Any logged-in user (customer, employee or admin) has a cart. Guests don't:
// cart rows are saved under a user account.
router.use(requireAuth);

// GET /api/cart
// The logged-in user's cart. Lines whose variant or item was hidden since they
// were added have available: false.
router.get("/", async (req, res) => {
  try {
    const items = await listCart(req.user.id);
    res.json({ items });
  } catch (err) {
    console.error("Get cart error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

export default router;
