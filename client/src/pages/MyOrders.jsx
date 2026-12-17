import { Link } from "react-router";
import { useRequireUser } from "../hooks/useRequireUser";
import { useApiData } from "../hooks/useApiData";
import OrderCard from "../components/OrderCard";

// Orders still on their way to the customer. Everything else (picked up or
// cancelled) is finished and goes under "Past orders".
const ACTIVE_STATUSES = ["submitted", "in_progress", "ready"];

// /orders: the logged-in user's own orders (any role; staff see everyone's
// orders on the Order Queue instead). Active orders first, soonest pickup at
// the top, then past orders, newest first.
function MyOrders() {
  const user = useRequireUser();
  if (!user) return null; // being sent to the login page

  // A separate component, so the list only loads once we know someone is
  // logged in (a guest's request would just get a 401).
  return <OrderLists />;
}

function OrderLists() {
  const { data, error, loading } = useApiData("/api/orders");

  if (loading) return <p>Loading your orders...</p>;
  if (error) return <p className="error-message">{error}</p>;

  const { orders } = data; // newest first, from the server

  if (orders.length === 0) {
    return (
      <div>
        <h2>My Orders</h2>
        <p className="info-message">
          You haven't placed any orders yet. <Link to="/catalog">Browse the catalog</Link>{" "}
          to start one.
        </p>
      </div>
    );
  }

  // "2026-12-16" strings sort correctly as text, so localeCompare puts the
  // soonest pickup first. (filter() makes a new array, so sorting it doesn't
  // change `orders`.)
  const active = orders
    .filter((o) => ACTIVE_STATUSES.includes(o.status))
    .sort((a, b) => a.pickup_date.localeCompare(b.pickup_date));
  const past = orders.filter((o) => !ACTIVE_STATUSES.includes(o.status));

  return (
    <div>
      <h2>My Orders</h2>

      <section className="order-list-section">
        <h3>Active orders</h3>
        {active.length === 0 ? (
          <p className="hint">
            No active orders. <Link to="/catalog">Start a new order</Link>
          </p>
        ) : (
          <OrderList orders={active} />
        )}
      </section>

      {past.length > 0 && (
        <section className="order-list-section">
          <h3>Past orders</h3>
          <OrderList orders={past} />
        </section>
      )}
    </div>
  );
}

function OrderList({ orders }) {
  return (
    <ul className="order-list">
      {orders.map((order) => (
        <li key={order.id}>
          <OrderCard order={order} />
        </li>
      ))}
    </ul>
  );
}

export default MyOrders;
