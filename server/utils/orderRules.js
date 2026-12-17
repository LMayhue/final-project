// Cancel rules shared by /api/orders (a user's own orders) and
// /api/staff/orders. No SQL here: the controllers load the order first.

// Statuses each kind of user may cancel from.
// Customers: only before the order is ready. Staff: anything not yet picked up.
export const CUSTOMER_CANCELLABLE = ["submitted", "in_progress"];
export const STAFF_CANCELLABLE = ["submitted", "in_progress", "ready"];

// Why an order in `status` can't be cancelled by someone allowed to cancel
// from `allowedStatuses`, or null if it can be.
export function cancelProblem(status, allowedStatuses) {
  if (status === "cancelled") return "This order is already cancelled.";
  if (status === "picked_up") return "A picked-up order can't be cancelled.";
  if (!allowedStatuses.includes(status)) {
    return "This order is already ready for pickup. Please call the store to cancel it.";
  }
  return null;
}
