import { useState, useEffect, useCallback } from "react";
import { Link, useParams } from "react-router";
import { useRequireUser } from "../hooks/useRequireUser";
import { api } from "../utils/api";
import { formatDate, formatDateTime } from "../utils/dates";
import { STATUS_FLOW, STATUS_LABELS, statusMoves, canCancel } from "../utils/orderStatus";
import { STORE } from "../utils/storeInfo";
import { formatPhone, phoneHref } from "../utils/phone";

// /orders/:orderId: one order. Customers see only their own (the server
// answers 404 for anyone else's). Employees and admins see any order, with the
// customer's contact details, and can move its status one step either way.
function OrderDetail() {
  const user = useRequireUser();
  const { orderId } = useParams();
  const [order, setOrder] = useState(null);
  const [loadError, setLoadError] = useState("");

  const isStaff = user && (user.role === "employee" || user.role === "admin");
  // Staff open any order through the staff routes; everyone else (and staff
  // as shoppers, on other pages) uses /api/orders, which has only their own.
  const ordersApi = isStaff ? "/api/staff/orders" : "/api/orders";

  // useCallback keeps the same function between renders, so the effect below
  // only re-runs when the order id changes. Actions call it to reload.
  const loadOrder = useCallback(async () => {
    try {
      const data = await api(`${ordersApi}/${orderId}`);
      setOrder(data.order);
      setLoadError("");
    } catch (err) {
      setLoadError(err.message);
    }
  }, [ordersApi, orderId]);

  useEffect(() => {
    if (user) loadOrder();
  }, [user, loadOrder]);

  if (!user) return null; // being sent to the login page

  const backLink = isStaff ? (
    <Link to="/queue">Order queue</Link>
  ) : (
    <Link to="/orders">My orders</Link>
  );

  if (loadError) {
    return (
      <div>
        <p className="error-message">{loadError}</p>
        <p>Back to {backLink}</p>
      </div>
    );
  }
  if (!order) return <p>Loading the order...</p>;

  return (
    <div className="order-detail">
      <p className="breadcrumbs">{backLink} › Order #{order.id}</p>
      <h2>Order #{order.id}</h2>

      <StatusSteps order={order} />

      <dl className="order-facts">
        <div>
          <dt>Pickup date</dt>
          <dd>{formatDate(order.pickup_date)}</dd>
        </div>
        <div>
          <dt>Placed</dt>
          <dd>{formatDateTime(order.created_at)}</dd>
        </div>
        {isStaff && (
          <>
            <div>
              <dt>Customer</dt>
              <dd>{order.customer_username}</dd>
            </div>
            <div>
              <dt>Phone</dt>
              <dd>
                <a href={phoneHref(order.customer_phone)}>
                  {formatPhone(order.customer_phone)}
                </a>
              </dd>
            </div>
            <div>
              <dt>Language</dt>
              <dd>{order.customer_language || "No preference"}</dd>
            </div>
          </>
        )}
      </dl>

      <section className="order-section">
        <h3>
          {order.items.length === 1 ? "1 item" : `${order.items.length} items`}
        </h3>
        <ul className="order-lines">
          {order.items.map((line) => (
            <li key={line.id}>
              <span className="order-line-quantity">{line.quantity} ×</span>
              <span>
                <strong>{line.item_name}</strong>
                <br />
                {line.variant_label}
                {line.custom_length
                  ? ` · cut to ${line.custom_length} ft`
                  : line.stock_length && ` · ${line.stock_length}`}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {order.notes && (
        <section className="order-section">
          <h3>Notes</h3>
          {/* pre-wrap keeps the line breaks the customer typed. */}
          <p className="order-notes">{order.notes}</p>
        </section>
      )}

      <OrderActions
        order={order}
        isStaff={isStaff}
        ordersApi={ordersApi}
        onChanged={loadOrder}
      />
    </div>
  );
}

// Submitted → In Progress → Ready → Picked Up, with the current step
// highlighted. A cancelled order shows a notice instead, with when the server
// will delete it (deletes_at, 2 days after it was cancelled).
function StatusSteps({ order }) {
  if (order.status === "cancelled") {
    return (
      <p className="error-message">
        <strong>Cancelled</strong> on {formatDateTime(order.cancelled_at)}
        {/* Only staff are sent who cancelled it. */}
        {order.cancelled_by_username && ` by ${order.cancelled_by_username}`}.
        <br />
        This order will be deleted on {formatDateTime(order.deletes_at)}.
      </p>
    );
  }

  const current = STATUS_FLOW.indexOf(order.status);
  return (
    <ol className="status-steps">
      {STATUS_FLOW.map((status, i) => {
        let className = "status-step";
        if (i < current) className += " done";
        if (i === current) className += " current";
        return (
          <li
            key={status}
            className={className}
            aria-current={i === current ? "step" : undefined}
          >
            {STATUS_LABELS[status]}
          </li>
        );
      })}
    </ol>
  );
}

// The buttons under the order: status moves for staff, and cancel. The two
// moves that can't be undone (Picked Up, and cancelling) ask once more first.
// The server checks every rule again.
function OrderActions({ order, isStaff, ordersApi, onChanged }) {
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [confirmingPickup, setConfirmingPickup] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const { forward, back } = isStaff
    ? statusMoves(order.status)
    : { forward: null, back: null };
  const cancellable = canCancel(order.status, isStaff);

  async function run(request) {
    setBusy(true);
    setError("");
    try {
      await request;
      setConfirmingCancel(false);
      setConfirmingPickup(false);
      await onChanged(); // reload the order to show its new status
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function moveTo(status) {
    // Only staff see these buttons, and only the staff route allows it.
    run(api(`/api/staff/orders/${order.id}/status`, { method: "PATCH", body: { status } }));
  }

  function cancel() {
    run(api(`${ordersApi}/${order.id}/cancel`, { method: "POST" }));
  }

  // A customer's order that's ready can only be cancelled by calling.
  const customerReady = !isStaff && order.status === "ready";

  if (!forward && !back && !cancellable && !customerReady) {
    return null; // nothing left to do with this order
  }

  return (
    <section className="order-section order-actions">
      {error && <p className="error-message">{error}</p>}

      {customerReady && (
        <p className="success-message">
          Your order is ready for pickup. To cancel it now, please call the store at{" "}
          <a href={STORE.phoneHref}>{STORE.phone}</a>.
        </p>
      )}

      {/* Picked Up is final (nothing moves out of it), so it asks first. */}
      {confirmingPickup ? (
        <p className="order-confirm">
          Mark this order as picked up? It can't be undone.{" "}
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy}
            onClick={() => moveTo("picked_up")}
          >
            Yes, picked up
          </button>{" "}
          <button
            type="button"
            className="btn btn-secondary"
            disabled={busy}
            onClick={() => setConfirmingPickup(false)}
          >
            Not yet
          </button>
        </p>
      ) : (
        (forward || back) && (
          <div className="order-action-row">
            {forward && (
              <button
                type="button"
                className="btn btn-primary btn-large"
                disabled={busy}
                onClick={() =>
                  forward === "picked_up" ? setConfirmingPickup(true) : moveTo(forward)
                }
              >
                Move to {STATUS_LABELS[forward]}
              </button>
            )}
            {back && (
              <button
                type="button"
                className="btn btn-secondary btn-large"
                disabled={busy}
                onClick={() => moveTo(back)}
              >
                Back to {STATUS_LABELS[back]}
              </button>
            )}
          </div>
        )
      )}

      {cancellable &&
        (confirmingCancel ? (
          <p className="order-confirm">
            Cancel this order? It can't be undone.{" "}
            <button type="button" className="btn btn-danger" disabled={busy} onClick={cancel}>
              Yes, cancel it
            </button>{" "}
            <button
              type="button"
              className="btn btn-secondary"
              disabled={busy}
              onClick={() => setConfirmingCancel(false)}
            >
              Keep it
            </button>
          </p>
        ) : (
          <p>
            <button
              type="button"
              className="btn btn-link-danger"
              disabled={busy}
              onClick={() => setConfirmingCancel(true)}
            >
              Cancel order
            </button>
          </p>
        ))}
    </section>
  );
}

export default OrderDetail;
