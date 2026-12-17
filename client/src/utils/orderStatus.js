// Order statuses and the rules for moving between them, shared by the order
// pages. These mirror the server's rules, which are what actually count:
// STATUS_FLOW and the one-step moves in server/controllers/staffOrders.js,
// and the cancel rules in server/utils/orderRules.js. The client only uses
// them to decide which buttons to show.

// The normal path of an order, in order.
export const STATUS_FLOW = ["submitted", "in_progress", "ready", "picked_up"];

// What each status is called on screen.
export const STATUS_LABELS = {
  submitted: "Submitted",
  in_progress: "In Progress",
  ready: "Ready",
  picked_up: "Picked Up",
  cancelled: "Cancelled",
};

// Staff move an order one step forward or one step back (back is for undoing
// a mistake). Finished orders can't move. Returns { forward, back }, either
// of which may be null.
export function statusMoves(status) {
  const i = STATUS_FLOW.indexOf(status);
  if (i === -1 || status === "picked_up") {
    return { forward: null, back: null }; // cancelled or picked up
  }
  return {
    forward: STATUS_FLOW[i + 1] || null,
    back: STATUS_FLOW[i - 1] || null,
  };
}

// Customers can cancel until the order is ready; staff until it's picked up.
export function canCancel(status, isStaff) {
  const allowed = isStaff
    ? ["submitted", "in_progress", "ready"]
    : ["submitted", "in_progress"];
  return allowed.includes(status);
}
