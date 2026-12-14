import express from "express";
import { requireAuth, isStaff } from "../middleware/auth.js";
import {
  earliestPickupDate,
  latestPickupDate,
  checkPickupDate,
} from "../utils/pickupDates.js";
import {
  ORDER_STATUSES,
  createOrderFromCart,
  listOrdersForUser,
  listAllOrders,
} from "../models/orders.js";

const router = express.Router();

// Longest order note, in characters.
const MAX_NOTES_LENGTH = 500;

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

// POST /api/orders
// Body: { pickup_date: "YYYY-MM-DD", notes? }
// Places an order from everything in the user's cart and empties the cart.
// The pickup date is always checked here against the store's rules, whatever
// the browser allowed. Refused if the cart is empty or has unavailable lines.
router.post("/", async (req, res) => {
  const pickupDate = req.body.pickup_date;

  const notesGiven = req.body.notes !== undefined && req.body.notes !== null;
  if (notesGiven && typeof req.body.notes !== "string") {
    return res.status(400).json({ error: "Notes must be text." });
  }
  const notes = notesGiven ? req.body.notes.trim() || null : null; // blank = no notes
  if (notes && notes.length > MAX_NOTES_LENGTH) {
    return res.status(400).json({
      error: `Notes can be at most ${MAX_NOTES_LENGTH} characters.`,
    });
  }

  const dateProblem = checkPickupDate(pickupDate);
  if (dateProblem) {
    return res.status(400).json({ error: dateProblem });
  }

  try {
    const result = await createOrderFromCart(req.user.id, pickupDate, notes);
    if (result.problem === "empty") {
      return res.status(400).json({ error: "Your cart is empty." });
    }
    if (result.problem === "unavailable") {
      return res.status(400).json({
        error:
          "Some items in your cart are no longer available. Remove them and try again.",
      });
    }

    res.status(201).json({ order: result.order });
  } catch (err) {
    console.error("Create order error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// GET /api/orders?status=ready
// Customers get only their own orders, newest first. Staff (employees and
// admins) get every order, soonest pickup first, with the customer's username,
// phone and language. ?status= is optional and filters to one status.
router.get("/", async (req, res) => {
  const status = req.query.status || null;
  if (status && !ORDER_STATUSES.includes(status)) {
    return res.status(400).json({
      error: `Status must be one of: ${ORDER_STATUSES.join(", ")}.`,
    });
  }

  try {
    const orders = isStaff(req.user)
      ? await listAllOrders(status)
      : await listOrdersForUser(req.user.id, status);
    res.json({ orders });
  } catch (err) {
    console.error("List orders error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

export default router;
