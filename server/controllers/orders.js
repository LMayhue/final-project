import express from "express";
import { requireAuth } from "../middleware/auth.js";
import {
  earliestPickupDate,
  latestPickupDate,
  checkPickupDate,
} from "../utils/pickupDates.js";
import {
  ORDER_STATUSES,
  createOrderFromCart,
  listOrdersForUser,
  findOrderById,
  listOrderItems,
  cancelOrder,
} from "../models/orders.js";
import { CUSTOMER_CANCELLABLE, cancelProblem } from "../utils/orderRules.js";
import { parseId } from "../utils/ids.js";
import { notifyOrderPlaced, notifyOrderCancelled } from "../notifications/notify.js";

const router = express.Router();

// Longest order note, in characters.
const MAX_NOTES_LENGTH = 500;

// Mounted at /api/orders: the logged-in user's OWN orders. Anyone logged in
// (customer, employee or admin) can place orders, so every role uses these
// routes the same way. Staff work on everyone's orders through
// /api/staff/orders (controllers/staffOrders.js).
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

    // Text and notify the customer, and notify staff (errors are only logged).
    await notifyOrderPlaced(result.order, req.user);
    res.status(201).json({ order: result.order });
  } catch (err) {
    console.error("Create order error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// GET /api/orders?status=ready
// The user's own orders, newest first. ?status= is optional and filters to
// one status. (Staff see everyone's orders at GET /api/staff/orders.)
router.get("/", async (req, res) => {
  const status = req.query.status || null;
  if (status && !ORDER_STATUSES.includes(status)) {
    return res.status(400).json({
      error: `Status must be one of: ${ORDER_STATUSES.join(", ")}.`,
    });
  }

  try {
    const orders = await listOrdersForUser(req.user.id, status);
    res.json({ orders });
  } catch (err) {
    console.error("List orders error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// GET /api/orders/:id
// One of the user's own orders, with its lines. Anyone else's order gets the
// same 404 as a missing one, so ids can't be probed. (Staff open any order,
// with the customer's details, at GET /api/staff/orders/:id.)
router.get("/:id", async (req, res) => {
  const orderId = parseId(req.params.id);
  if (!orderId) {
    return res.status(400).json({ error: "Invalid order id." });
  }

  try {
    const order = await findOrderById(orderId);
    if (!order || order.user_id !== req.user.id) {
      return res.status(404).json({ error: "Order not found." });
    }

    const items = await listOrderItems(orderId);

    // Leave out the customer-details fields: they're for the staff routes.
    const {
      user_id,
      customer_username,
      customer_phone,
      customer_language,
      cancelled_by_username,
      ...summary
    } = order;

    res.json({ order: { ...summary, items } });
  } catch (err) {
    console.error("Get order error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// POST /api/orders/:id/cancel
// Cancels one of the user's own orders (others' get a 404), only while it is
// submitted or in progress. Once it's ready, the customer calls the store and
// staff cancel it through POST /api/staff/orders/:id/cancel.
router.post("/:id/cancel", async (req, res) => {
  const orderId = parseId(req.params.id);
  if (!orderId) {
    return res.status(400).json({ error: "Invalid order id." });
  }

  try {
    const order = await findOrderById(orderId);
    if (!order || order.user_id !== req.user.id) {
      return res.status(404).json({ error: "Order not found." });
    }

    const problem = cancelProblem(order.status, CUSTOMER_CANCELLABLE);
    if (problem) {
      return res.status(400).json({ error: problem });
    }

    const cancelled = await cancelOrder(orderId, order.status, req.user.id);
    if (!cancelled) {
      return res.status(409).json({
        error: "This order was just changed by someone else. Reload and try again.",
      });
    }

    await notifyOrderCancelled(order, req.user);
    res.json({ order: cancelled });
  } catch (err) {
    console.error("Cancel order error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

export default router;
