import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router";
import { useRequireUser } from "../hooks/useRequireUser";
import { useApiData } from "../hooks/useApiData";
import { useCart } from "../hooks/useCart";
import { api } from "../utils/api";
import { formatDate, isSunday } from "../utils/dates";

// The same limits the server enforces: MAX_QUANTITY in server/controllers/cart.js
// and MAX_NOTES_LENGTH in server/controllers/orders.js.
const MAX_QUANTITY = 9999;
const MAX_NOTES = 500;

// /cart: the logged-in user's cart, and checkout (pickup date, notes) below it.
// Any logged-in role has a cart. Guests are sent to the login page.
function Cart() {
  const user = useRequireUser();
  const navigate = useNavigate();
  const { setCartCount } = useCart();

  // null until the cart has loaded.
  const [items, setItems] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");

  // Quantity saves that haven't finished yet. Placing an order waits for them,
  // so a quantity changed just before tapping "Place order" is included.
  const pendingSaves = useRef(new Set());

  useEffect(() => {
    if (!user) return;
    api("/api/cart")
      .then((data) => {
        setItems(data.items);
        setCartCount(data.items.length);
      })
      .catch((err) => setLoadError(err.message));
  }, [user, setCartCount]);

  // Runs one cart change (each route returns the whole updated cart). The
  // navbar's cart number follows it.
  async function changeCart(request) {
    setError("");
    pendingSaves.current.add(request);
    try {
      const data = await request;
      setItems(data.items);
      setCartCount(data.items.length);
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      pendingSaves.current.delete(request);
    }
  }

  function saveQuantity(line, quantity) {
    return changeCart(
      api(`/api/cart/${line.id}`, { method: "PATCH", body: { quantity } })
    );
  }

  function removeLine(line) {
    return changeCart(api(`/api/cart/${line.id}`, { method: "DELETE" }));
  }

  function emptyCart() {
    return changeCart(api("/api/cart", { method: "DELETE" }));
  }

  async function placeOrder(pickupDate, notes) {
    // Let any quantity saves finish first.
    await Promise.allSettled([...pendingSaves.current]);
    const data = await api("/api/orders", {
      method: "POST",
      body: { pickup_date: pickupDate, notes },
    });
    setCartCount(0); // placing the order emptied the cart
    navigate(`/orders/${data.order.id}`);
  }

  if (!user) return null; // being sent to the login page
  if (loadError) return <p className="error-message">{loadError}</p>;
  if (items === null) return <p>Loading your cart...</p>;

  if (items.length === 0) {
    return (
      <div>
        <h2>Your cart</h2>
        <p className="info-message">
          Your cart is empty. <Link to="/catalog">Browse the catalog</Link> to add
          parts.
        </p>
      </div>
    );
  }

  const unavailableCount = items.filter((line) => !line.available).length;

  return (
    <div>
      <h2>Your cart</h2>
      {error && <p className="error-message">{error}</p>}

      <ul className="cart-lines">
        {items.map((line) => (
          // key includes the quantity, so the box resets to the saved number
          // whenever the server's quantity changes.
          <CartLine
            key={`${line.id}-${line.quantity}`}
            line={line}
            onSaveQuantity={saveQuantity}
            onRemove={removeLine}
            onInvalid={setError}
          />
        ))}
      </ul>

      <EmptyCartButton onEmpty={emptyCart} />

      <CheckoutForm unavailableCount={unavailableCount} onPlaceOrder={placeOrder} />
    </div>
  );
}

// One cart line. The quantity saves when the box loses focus (or on Enter).
function CartLine({ line, onSaveQuantity, onRemove, onInvalid }) {
  const [quantity, setQuantity] = useState(String(line.quantity));
  const [busy, setBusy] = useState(false);

  async function handleBlur() {
    if (quantity === String(line.quantity)) return; // nothing changed

    // Number.isInteger rejects "", "2.5" and "abc", so a half-typed or
    // mistyped number is never sent: the box goes back to the saved number.
    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QUANTITY) {
      onInvalid(
        `Quantity for ${line.item_name} must be a whole number from 1 to ${MAX_QUANTITY}. It's still ${line.quantity}.`
      );
      setQuantity(String(line.quantity));
      return;
    }

    setBusy(true);
    const saved = await onSaveQuantity(line, qty);
    if (!saved) {
      setQuantity(String(line.quantity));
      setBusy(false);
    }
    // On success the cart reloads and this line is replaced (see key above).
  }

  async function handleRemove() {
    setBusy(true);
    const removed = await onRemove(line);
    if (!removed) setBusy(false);
  }

  return (
    <li className={line.available ? "cart-line" : "cart-line unavailable"}>
      <div className="cart-line-details">
        <Link to={`/items/${line.item_id}`} className="cart-line-name">
          {line.item_name}
        </Link>
        <span>
          {line.variant_label}
          {line.custom_length
            ? ` · cut to ${line.custom_length} ft`
            : line.stock_length && ` · ${line.stock_length}`}
        </span>
        {!line.available && (
          <span className="cart-line-warning">
            No longer available. Remove it to place your order.
          </span>
        )}
      </div>

      <div className="cart-line-controls">
        <label className="cart-line-quantity">
          Qty
          <input
            type="number"
            inputMode="numeric"
            min="1"
            max={MAX_QUANTITY}
            step="1"
            value={quantity}
            disabled={busy || !line.available}
            onChange={(e) => setQuantity(e.target.value)}
            onBlur={handleBlur}
            onKeyDown={(e) => {
              // Enter saves this line (by leaving the box) instead of doing
              // anything else on the page.
              if (e.key === "Enter") {
                e.preventDefault();
                e.target.blur();
              }
            }}
          />
        </label>
        <button
          type="button"
          className="btn btn-link-danger"
          onClick={handleRemove}
          disabled={busy}
        >
          Remove
        </button>
      </div>
    </li>
  );
}

// Asks once more before emptying the whole cart, right where the button was.
function EmptyCartButton({ onEmpty }) {
  const [asking, setAsking] = useState(false);

  if (!asking) {
    return (
      <p className="cart-empty-row">
        <button type="button" className="btn btn-link-danger" onClick={() => setAsking(true)}>
          Empty cart
        </button>
      </p>
    );
  }

  return (
    <p className="cart-empty-row">
      Remove everything from your cart?{" "}
      <button type="button" className="btn btn-danger" onClick={onEmpty}>
        Yes, empty it
      </button>{" "}
      <button type="button" className="btn btn-secondary" onClick={() => setAsking(false)}>
        Keep it
      </button>
    </p>
  );
}

// Pickup date and notes. The date picker only offers dates in the allowed
// range from /api/orders/pickup-window; Sundays are caught here too, and the
// server checks the date again when the order is placed.
function CheckoutForm({ unavailableCount, onPlaceOrder }) {
  const { data: pickupWindow, error: windowError } = useApiData(
    "/api/orders/pickup-window"
  );
  const [pickupDate, setPickupDate] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (!pickupDate) {
      return setError("Please choose a pickup date.");
    }
    if (isSunday(pickupDate)) {
      return setError("The store is closed on Sundays. Please choose another day.");
    }

    setSubmitting(true);
    try {
      await onPlaceOrder(pickupDate, notes);
      // onPlaceOrder goes to the new order's page.
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="checkout">
      <h3>Checkout</h3>
      <p className="hint">
        No payment online: you pay at the counter when you pick up. Orders placed
        before noon can be picked up the same day.
      </p>

      {windowError && <p className="error-message">{windowError}</p>}

      <div className="form-group">
        <label htmlFor="pickup-date">Pickup date</label>
        <input
          id="pickup-date"
          type="date"
          min={pickupWindow?.earliest}
          max={pickupWindow?.latest}
          value={pickupDate}
          onChange={(e) => setPickupDate(e.target.value)}
          required
        />
        {pickupWindow && (
          <span className="hint">
            From {formatDate(pickupWindow.earliest)} to {formatDate(pickupWindow.latest)},
            any day but Sunday.
          </span>
        )}
      </div>

      <div className="form-group">
        <label htmlFor="notes">Notes (optional)</label>
        <textarea
          id="notes"
          rows="3"
          maxLength={MAX_NOTES}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Anything we should know, like who's picking it up"
        />
        <span className="hint">
          {notes.length} / {MAX_NOTES} characters
        </span>
      </div>

      {unavailableCount > 0 && (
        <p className="error-message">
          {unavailableCount === 1
            ? "1 item in your cart is no longer available."
            : `${unavailableCount} items in your cart are no longer available.`}{" "}
          Remove {unavailableCount === 1 ? "it" : "them"} to place your order.
        </p>
      )}
      {error && <p className="error-message">{error}</p>}

      <button
        type="submit"
        className="btn btn-primary btn-large"
        disabled={submitting || unavailableCount > 0}
      >
        {submitting ? "Placing order..." : "Place order"}
      </button>
    </form>
  );
}

export default Cart;
