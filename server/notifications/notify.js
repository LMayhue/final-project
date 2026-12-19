import { createNotification, notifyActiveStaff } from "../models/notifications.js";
import { findQuestion, findQuestionOwner } from "../models/board.js";
import { sendSms } from "./sms.js";

// Who gets told what. The routes call these after the change has been saved:
//   customers: an in-site notice and a text message when their order is
//              placed, whenever its status changes, and when it's cancelled
//   staff:     an in-site notice for each new order (not the one who placed it)
//   askers:    an in-site notice when someone answers their Expert Advice
//              question
//
// A notification that fails (e.g. the database hiccups) is logged, never
// thrown: the order or answer has already been saved, so the request still
// succeeds.

// "2027-01-01" -> "Fri, Jan 1", for messages. (DATE columns arrive as plain
// "YYYY-MM-DD" strings; "T00:00" reads it as local midnight.)
function pickupDay(isoDate) {
  return new Date(`${isoDate}T00:00`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

// What the customer is told when an order moves to a status.
const STATUS_MESSAGES = {
  submitted: (id) => `Order #${id} is back to Submitted.`,
  in_progress: (id) => `We're pulling the parts for order #${id}.`,
  ready: (id) => `Order #${id} is ready for pickup.`,
  picked_up: (id) => `Order #${id} was picked up. Thank you!`,
};

// Tells a customer about their order: an in-site notice and a text.
async function tellCustomer({ userId, phone, orderId, message }) {
  await createNotification({ userId, orderId, message });
  await sendSms(phone, message);
}

// Runs one notification, logging any error instead of throwing it.
async function safely(label, work) {
  try {
    await work();
  } catch (err) {
    console.error(`Notification error (${label}):`, err);
  }
}

// A new order. order: { id, pickup_date }; customer: the user who placed it
// ({ id, phone, username }).
export function notifyOrderPlaced(order, customer) {
  return safely("order placed", async () => {
    const day = pickupDay(order.pickup_date);
    await tellCustomer({
      userId: customer.id,
      phone: customer.phone,
      orderId: order.id,
      message: `We got order #${order.id}. It will be ready for pickup ${day}.`,
    });
    await notifyActiveStaff({
      orderId: order.id,
      message: `New order #${order.id} from ${customer.username}, for pickup ${day}.`,
      exceptUserId: customer.id, // staff placing their own order aren't told twice
    });
  });
}

// A status change by staff. order: the order as it was (from findOrderById,
// with user_id and customer_phone); newStatus: what it is now.
export function notifyStatusChanged(order, newStatus) {
  return safely("status change", () =>
    tellCustomer({
      userId: order.user_id,
      phone: order.customer_phone,
      orderId: order.id,
      message: STATUS_MESSAGES[newStatus](order.id),
    })
  );
}

// A cancellation, by the customer or by staff. order: as for
// notifyStatusChanged; cancelledBy: the user who cancelled it.
export function notifyOrderCancelled(order, cancelledBy) {
  const byCustomer = cancelledBy.id === order.user_id;
  return safely("cancellation", () =>
    tellCustomer({
      userId: order.user_id,
      phone: order.customer_phone,
      orderId: order.id,
      message: byCustomer
        ? `You cancelled order #${order.id}.`
        : `Order #${order.id} was cancelled by the store. Call us if you have questions.`,
    })
  );
}

// A new answer on a question. Its author gets an in-site notice (no text),
// unless they answered it themselves.
export function notifyNewAnswer(questionId, answerer) {
  return safely("new answer", async () => {
    const owner = await findQuestionOwner(questionId);
    if (!owner || owner.user_id === answerer.id) return;
    const question = await findQuestion(questionId, null);
    await createNotification({
      userId: owner.user_id,
      questionId,
      message: `${answerer.username} answered your question "${question.title}".`,
    });
  });
}
