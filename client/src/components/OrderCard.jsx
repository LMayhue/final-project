import { Link } from "react-router";
import { STATUS_LABELS } from "../utils/orderStatus";
import { formatDate, formatDateTime } from "../utils/dates";
import { formatPhone } from "../utils/phone";

// One order in a list, as a card linking to its page (/orders/:id): number,
// status, pickup date, how many items, and when it was placed (and, for a
// cancelled order, when it will be deleted). Used by My
// Orders and the staff Order Queue. showCustomer (the queue) also shows who
// placed it: username, phone and language. The phone is plain text here,
// since a tap-to-call link can't sit inside the card's own link; the order
// page has one.
function OrderCard({ order, showCustomer = false }) {
  const items = order.line_count === 1 ? "1 item" : `${order.line_count} items`;

  return (
    <Link to={`/orders/${order.id}`} className="order-card">
      <span className="order-card-top">
        <strong>Order #{order.id}</strong>
        {/* status-badge-ready, status-badge-cancelled, ... pick the color. */}
        <span className={`status-badge status-badge-${order.status}`}>
          {order.status === "ready" ? "Ready for pickup" : STATUS_LABELS[order.status]}
        </span>
      </span>
      {showCustomer && (
        <span className="order-card-customer">
          {order.customer_username} · {formatPhone(order.customer_phone)}
          {order.customer_language && ` · ${order.customer_language}`}
        </span>
      )}
      <span>
        Pickup {formatDate(order.pickup_date)} · {items}
      </span>
      <span className="hint">
        Placed {formatDateTime(order.created_at)}
        {/* Cancelled orders are deleted 2 days after they're cancelled. */}
        {order.deletes_at && ` · Deleted ${formatDateTime(order.deletes_at)}`}
      </span>
    </Link>
  );
}

export default OrderCard;
