import { useState } from "react";
import { Link, useParams, useLocation } from "react-router";
import { useApiData } from "../hooks/useApiData";
import { useAuth } from "../hooks/useAuth";
import { useCart } from "../hooks/useCart";
import { api } from "../utils/api";

// The same limits the server enforces (server/controllers/cart.js). The
// server always checks them again; these just catch mistakes before sending.
const MAX_QUANTITY = 9999;
const MAX_LENGTH = 9999;

// /items/:itemId: one item, its sizes (variants), and the add-to-cart form.
// Guests can look but are asked to log in to order. Admins also get an
// "Edit item" button that opens the item in the catalog editor (the editor's
// pages and routes check the admin role themselves).
function ItemDetail() {
  const { itemId } = useParams();
  const { user } = useAuth();
  const { data, error, loading } = useApiData(`/api/items/${itemId}`);

  if (loading) return <p>Loading...</p>;
  if (error) {
    return (
      <div>
        <p className="error-message">{error}</p>
        <Link to="/catalog">Back to the catalog</Link>
      </div>
    );
  }

  const { item } = data;

  return (
    <div>
      <p className="breadcrumbs">
        <Link to="/catalog">Catalog</Link> ›{" "}
        <Link to={`/catalog/${item.category_id}`}>{item.category_name}</Link>
      </p>
      <div className="account-heading">
        <h2>{item.name}</h2>
        {user?.role === "admin" && (
          <Link to={`/admin/catalog/items/${item.id}`} className="btn btn-secondary btn-small">
            Edit item
          </Link>
        )}
      </div>
      <div className="item-detail">
        <ItemImage item={item} />
        <div className="item-detail-form">
          {item.variants.length === 0 ? (
            <p>No sizes of this item can be ordered right now.</p>
          ) : (
            // key: start with a fresh form if the user goes to a different item.
            <AddToCartForm key={item.id} item={item} />
          )}
        </div>
      </div>
    </div>
  );
}

// The item's picture from client/public/images/items/, or a placeholder box
// when it has none (image_file is null).
function ItemImage({ item }) {
  if (!item.image_file) {
    return <div className="item-image item-image-missing">No picture yet</div>;
  }
  return (
    <img
      className="item-image"
      src={`/images/items/${item.image_file}`}
      alt={item.name}
    />
  );
}

function AddToCartForm({ item }) {
  const { user } = useAuth();
  const { setCartCount } = useCart();
  const location = useLocation();

  // With only one size, pick it for them.
  const [variantId, setVariantId] = useState(
    item.variants.length === 1 ? item.variants[0].id : null
  );
  // "stock" (the length it comes in, e.g. a 20 ft stick) or "custom" (cut to
  // the number of feet typed in the box). Only used for sizes that offer both.
  const [lengthChoice, setLengthChoice] = useState("stock");
  const [quantity, setQuantity] = useState("1");
  const [length, setLength] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const variant = item.variants.find((v) => v.id === variantId);
  // A size can come in a stock length, be cut to length, or both (then the
  // customer picks one in the Length menu). needsLength: show the feet box.
  const hasStock = Boolean(variant?.stock_length);
  const canCut = Boolean(variant?.allows_custom_length);
  const needsLength = canCut && (!hasStock || lengthChoice === "custom");

  // A new size starts at its stock length again.
  function pickSize(id) {
    setVariantId(id);
    setLengthChoice("stock");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setMessage("");

    // Number() turns "2.5" into 2.5 and "abc" into NaN; Number.isInteger
    // rejects both, so only whole numbers get through.
    const qty = Number(quantity);
    if (!variant) {
      return setError("Please choose a size.");
    }
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QUANTITY) {
      return setError(`Quantity must be a whole number from 1 to ${MAX_QUANTITY}.`);
    }
    const feet = Number(length);
    if (needsLength && (!Number.isInteger(feet) || feet < 1 || feet > MAX_LENGTH)) {
      return setError(`Length must be a whole number of feet from 1 to ${MAX_LENGTH}.`);
    }

    setSubmitting(true);
    try {
      // The server sends back the whole cart; its line count goes on the
      // navbar's cart icon.
      const data = await api("/api/cart", {
        method: "POST",
        body: {
          variant_id: variant.id,
          quantity: qty,
          custom_length: needsLength ? feet : null,
        },
      });
      setCartCount(data.items.length);
      const lengthText = needsLength
        ? ` cut to ${feet} ft`
        : hasStock
          ? `, ${variant.stock_length}`
          : "";
      setMessage(`Added ${qty} × ${variant.label}${lengthText} to your cart.`);
      setQuantity("1");
      setLength("");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="add-to-cart">
      <div className="form-group">
        <label htmlFor="variant">Size</label>
        {/* A select's value is always a string, so variantId is turned back
            into a number with Number(). "" is the "Choose a size" option. */}
        <select
          id="variant"
          value={variantId ?? ""}
          onChange={(e) => pickSize(e.target.value ? Number(e.target.value) : null)}
        >
          {item.variants.length > 1 && <option value="">Choose a size</option>}
          {item.variants.map((v) => (
            <option key={v.id} value={v.id}>
              {v.label}
              {v.allows_custom_length && !v.stock_length ? " (cut to length)" : ""}
            </option>
          ))}
        </select>
      </div>

      {/* Pipe: the stock length, cut to length, or a menu of both. */}
      {hasStock && canCut && (
        <div className="form-group">
          <label htmlFor="length-choice">Length</label>
          <select
            id="length-choice"
            value={lengthChoice}
            onChange={(e) => setLengthChoice(e.target.value)}
          >
            <option value="stock">{variant.stock_length}</option>
            <option value="custom">Custom length (cut to order)</option>
          </select>
        </div>
      )}
      {hasStock && !canCut && <p className="hint">Comes as a {variant.stock_length}.</p>}

      {user ? (
        <>
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="quantity">Quantity</label>
              <input
                id="quantity"
                type="number"
                inputMode="numeric"
                min="1"
                max={MAX_QUANTITY}
                step="1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                required
              />
            </div>
            {needsLength && (
              <div className="form-group">
                {/* With a Length menu above, this box only needs "Feet". */}
                <label htmlFor="length">{hasStock ? "Feet (whole numbers)" : "Length (whole feet)"}</label>
                <input
                  id="length"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max={MAX_LENGTH}
                  step="1"
                  value={length}
                  onChange={(e) => setLength(e.target.value)}
                  required
                />
              </div>
            )}
          </div>

          {error && <p className="error-message">{error}</p>}
          {message && (
            <p className="success-message">
              {message} <Link to="/cart">View cart</Link>
            </p>
          )}

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? "Adding..." : "Add to cart"}
          </button>
        </>
      ) : (
        <p className="info-message">
          {/* After logging in, Login sends them back to this item. */}
          <Link to="/login" state={{ from: location.pathname }}>
            Log in
          </Link>{" "}
          to add items to a cart and place an order.
        </p>
      )}
    </form>
  );
}

export default ItemDetail;
