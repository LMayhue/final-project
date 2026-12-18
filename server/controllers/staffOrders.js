import express from "express";
import { requireStaff } from "../middleware/auth.js";
import {
  ORDER_STATUSES,
  STATUS_FLOW,
  listAllOrders,
  findOrderById,
  listOrderItems,
  updateOrderStatus,
  cancelOrder,
} from "../models/orders.js";
import { STAFF_CANCELLABLE, cancelProblem } from "../utils/orderRules.js";
import { parseId } from "../utils/ids.js";
import { notifyStatusChanged, notifyOrderCancelled } from "../notifications/notify.js";

// Mounted at /api/staff/orders. Employees and admins work on everyone's
// orders here. Their own orders (as a shopper) go through /api/orders.
const router = express.Router();

// Every route here is staff-only: 401 if not logged in, 403 for customers.
router.use(requireStaff);

// GET /api/staff/orders?status=submitted,in_progress,ready
// Every order, soonest pickup first, with the customer's username, phone and
// language. ?status= is optional: one status, or several separated by commas
// (the Order Queue's "to do" view asks for the three unfinished ones).
router.get("/", async (req, res) => {
  // "a,b" -> ["a", "b"]; no ?status (or an empty one) -> null, meaning every
  // status. ?status=a&status=b arrives as an array instead of text, and is refused.
  const input = req.query.status;
  const statuses = input === undefined || input === "" ? null : String(input).split(",");
  const valid =
    statuses === null ||
    (typeof input === "string" && statuses.every((s) => ORDER_STATUSES.includes(s)));
  if (!valid) {
    return res.status(400).json({
      error: `Status must be one or more of: ${ORDER_STATUSES.join(", ")}.`,
    });
  }

  try {
    const orders = await listAllOrders(statuses);
    res.json({ orders });
  } catch (err) {
    console.error("Staff list orders error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// GET /api/staff/orders/:id
// Any order with its lines, the customer's username, phone and language, and
// who cancelled it (if anyone).
router.get("/:id", async (req, res) => {
  const orderId = parseId(req.params.id);
  if (!orderId) {
    return res.status(400).json({ error: "Invalid order id." });
  }

  try {
    const order = await findOrderById(orderId);
    if (!order) {
      return res.status(404).json({ error: "Order not found." });
    }

    const items = await listOrderItems(orderId);
    const { user_id, ...details } = order; // the id isn't needed on the page
    res.json({ order: { ...details, items } });
  } catch (err) {
    console.error("Staff get order error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// Which statuses an order may move to from its current status: one step
// forward or one step back along STATUS_FLOW (back is for undoing a mistake).
// Picked-up and cancelled orders are finished, so they can't move at all.
function allowedNextStatuses(current) {
  if (current === "picked_up" || current === "cancelled") return [];
  const i = STATUS_FLOW.indexOf(current);
  return [STATUS_FLOW[i - 1], STATUS_FLOW[i + 1]].filter(Boolean);
}

// PATCH /api/staff/orders/:id/status
// Body: { status }   e.g. { "status": "ready" }
// Moves an order one step forward or back. Cancelling uses
// POST /api/staff/orders/:id/cancel instead.
router.patch("/:id/status", async (req, res) => {
  const orderId = parseId(req.params.id);
  const newStatus = req.body.status;

  if (!orderId) {
    return res.status(400).json({ error: "Invalid order id." });
  }
  if (newStatus === "cancelled") {
    return res
      .status(400)
      .json({ error: "Use the cancel action to cancel an order." });
  }
  if (!STATUS_FLOW.includes(newStatus)) {
    return res.status(400).json({
      error: `Status must be one of: ${STATUS_FLOW.join(", ")}.`,
    });
  }

  try {
    const order = await findOrderById(orderId);
    if (!order) {
      return res.status(404).json({ error: "Order not found." });
    }
    if (!allowedNextStatuses(order.status).includes(newStatus)) {
      return res.status(400).json({
        error: `An order that is ${order.status} can't be changed to ${newStatus}.`,
      });
    }

    const updated = await updateOrderStatus(orderId, order.status, newStatus);
    if (!updated) {
      // Someone changed the status between our read and our update.
      return res.status(409).json({
        error: "This order was just changed by someone else. Reload and try again.",
      });
    }

    // Text and notify the customer (errors are only logged).
    await notifyStatusChanged(order, newStatus);
    res.json({ order: updated });
  } catch (err) {
    console.error("Update order status error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// POST /api/staff/orders/:id/cancel
// Cancels any order that hasn't been picked up (including ready ones, which
// customers can't cancel themselves). Records when and by whom.
router.post("/:id/cancel", async (req, res) => {
  const orderId = parseId(req.params.id);
  if (!orderId) {
    return res.status(400).json({ error: "Invalid order id." });
  }

  try {
    const order = await findOrderById(orderId);
    if (!order) {
      return res.status(404).json({ error: "Order not found." });
    }

    const problem = cancelProblem(order.status, STAFF_CANCELLABLE);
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
    console.error("Staff cancel order error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

export default router;
