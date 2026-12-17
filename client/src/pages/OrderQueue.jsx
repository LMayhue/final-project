import { useSearchParams } from "react-router";
import { useApiData } from "../hooks/useApiData";
import { formatDate, localDateString } from "../utils/dates";
import StaffOnly from "../components/StaffOnly";
import OrderCard from "../components/OrderCard";

// The Status menu's choices. `statuses` is what's sent to the API as
// ?status= (several are separated by commas); null means every order.
const VIEWS = {
  todo: { label: "To do (Submitted, In Progress, Ready)", statuses: "submitted,in_progress,ready" },
  submitted: { label: "Submitted", statuses: "submitted" },
  in_progress: { label: "In Progress", statuses: "in_progress" },
  ready: { label: "Ready", statuses: "ready" },
  picked_up: { label: "Picked Up", statuses: "picked_up" },
  cancelled: { label: "Cancelled", statuses: "cancelled" },
  all: { label: "All orders", statuses: null },
};

// Orders that still have to be pulled or handed over.
const UNFINISHED = ["submitted", "in_progress", "ready"];

// /queue: every order for employees and admins, grouped by pickup day,
// soonest first. Opens on the orders still to do. The chosen Status is kept
// in the URL (?view=ready), so going back from an order keeps it. Status
// changes happen on the order's own page.
function OrderQueue() {
  return (
    <StaffOnly>
      <Queue />
    </StaffOnly>
  );
}

function Queue() {
  const [searchParams, setSearchParams] = useSearchParams();
  const viewName = VIEWS[searchParams.get("view")] ? searchParams.get("view") : "todo";
  const view = VIEWS[viewName];

  const path = view.statuses
    ? `/api/staff/orders?status=${view.statuses}`
    : "/api/staff/orders";
  const { data, error, loading, reload } = useApiData(path);

  function chooseView(name) {
    // The default view needs no ?view= in the URL.
    setSearchParams(name === "todo" ? {} : { view: name }, { replace: true });
  }

  return (
    <div>
      <div className="queue-heading">
        <h2>Order Queue</h2>
        <button type="button" className="btn btn-secondary" onClick={reload} disabled={loading}>
          {loading ? "Loading..." : "Refresh"}
        </button>
      </div>

      <div className="form-group queue-filter">
        <label htmlFor="queue-view">Status</label>
        <select id="queue-view" value={viewName} onChange={(e) => chooseView(e.target.value)}>
          {Object.entries(VIEWS).map(([name, { label }]) => (
            <option key={name} value={name}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {error && <p className="error-message">{error}</p>}
      {data && <QueueDays orders={data.orders} viewName={viewName} />}
    </div>
  );
}

function QueueDays({ orders, viewName }) {
  if (orders.length === 0) {
    return (
      <p className="info-message">
        {viewName === "todo" ? "Nothing to do: every order is picked up or cancelled." : "No orders here."}
      </p>
    );
  }

  let days = groupByPickupDay(orders);
  // Finished orders are looked up afterwards, so show the most recent day first.
  if (viewName === "picked_up" || viewName === "cancelled") {
    days = days.reverse();
  }

  return (
    <>
      <p className="hint">{orders.length === 1 ? "1 order" : `${orders.length} orders`}</p>
      {days.map((day) => (
        <section key={day.key} className={`order-list-section queue-day queue-day-${day.key}`}>
          <h3>
            {day.heading} <span className="hint">({day.orders.length})</span>
          </h3>
          <ul className="order-list">
            {day.orders.map((order) => (
              <li key={order.id}>
                <OrderCard order={order} showCustomer />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

// Splits the orders (already sorted by pickup date, from the server) into
// days: [{ key, heading, orders }]. Unfinished orders whose pickup day has
// passed go together into one "Overdue" group at the top.
function groupByPickupDay(orders) {
  const today = localDateString();
  const tomorrow = localDateString(1);
  const days = [];

  for (const order of orders) {
    // "YYYY-MM-DD" strings compare in date order, so < means "an earlier day".
    const overdue = order.pickup_date < today && UNFINISHED.includes(order.status);
    const key = overdue ? "overdue" : order.pickup_date;

    let day = days.find((d) => d.key === key);
    if (!day) {
      let heading = formatDate(key);
      if (key === "overdue") heading = "Overdue (pickup day has passed)";
      else if (key === today) heading = `Today · ${formatDate(key)}`;
      else if (key === tomorrow) heading = `Tomorrow · ${formatDate(key)}`;

      day = { key, heading, orders: [] };
      // Overdue always goes first; other days keep the server's order.
      if (overdue) days.unshift(day);
      else days.push(day);
    }
    day.orders.push(order);
  }
  return days;
}

export default OrderQueue;
