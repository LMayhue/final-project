import { Link } from "react-router";
import { STATUS_LABELS } from "../utils/orderStatus";
import { formatDate, formatDateTime } from "../utils/dates";

// One order in a list, as a card linking to its page (/orders/:id): number,
// status, pickup date, how many items, and when it was placed. Used by My
// Orders; the staff Order Queue can reuse it.
function OrderCard({ order }) {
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
      <span>
        Pickup {formatDate(order.pickup_date)} · {items}
      </span>
      <span className="hint">Placed {formatDateTime(order.created_at)}</span>
    </Link>
  );
}

export default OrderCard;
