import { deleteExpiredCancelledOrders } from "../models/orders.js";

// Cancelled orders stay visible for 5 days, then are deleted for good.
// server.js calls startCancelledOrderCleanup() once when the server starts:
// it deletes the expired ones right away, then checks again every hour, so an
// order is gone within an hour of reaching 5 days.

const ONE_HOUR = 60 * 60 * 1000; // in milliseconds, as setInterval wants

// Runs the cleanup once. An error (e.g. the database is down) is logged
// instead of thrown, so it can't crash the server; the next run tries again.
export async function cleanUpCancelledOrders() {
  try {
    const deleted = await deleteExpiredCancelledOrders();
    if (deleted.length > 0) {
      console.log(`Deleted cancelled orders older than 5 days: #${deleted.join(", #")}`);
    }
  } catch (err) {
    console.error("Cancelled order cleanup error:", err);
  }
}

export function startCancelledOrderCleanup() {
  cleanUpCancelledOrders();
  setInterval(cleanUpCancelledOrders, ONE_HOUR);
}
