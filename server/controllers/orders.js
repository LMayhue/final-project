import express from "express";
import { requireAuth } from "../middleware/auth.js";
import { earliestPickupDate, latestPickupDate } from "../utils/pickupDates.js";

const router = express.Router();

// Every order route needs a logged-in user. Anyone logged in (customer,
// employee or admin) can place orders; what else they can do depends on role.
router.use(requireAuth);

// GET /api/orders/pickup-window
// The earliest and latest pickup dates allowed for an order placed right now,
// as "YYYY-MM-DD", so the checkout page can limit its date picker. The server
// still checks the chosen date again when the order is submitted.
router.get("/pickup-window", (req, res) => {
  const now = new Date();
  res.json({
    earliest: earliestPickupDate(now),
    latest: latestPickupDate(now),
  });
});

export default router;
