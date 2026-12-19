import { useState, useEffect } from "react";
import { Link, useParams } from "react-router";
import { api } from "../utils/api";
import AdminOnly from "../components/AdminOnly";
import MoveButtons from "../components/MoveButtons";

// Longest item name (the same as the server and migration 011).
const MAX_NAME = 100;

// /admin/catalog/:categoryId: the catalog editor's second page, one category's
// items, hidden ones included, in the order customers see them. Admins add an
// item (it goes to the end), move one up or down, and hide it or show it
// again. Each item opens its own page (/admin/catalog/items/:itemId), where
// it's renamed, moved to another category, and given a picture, sizes and
// lengths.
// The server checks all of this too.
function AdminCatalogCategory() {
  return (
    <AdminOnly message="Only admins can edit the catalog.">
      <CategoryItemsPage />
    </AdminOnly>
  );
}

function CategoryItemsPage() {
  const { categoryId } = useParams();
  const [category, setCategory] = useState(null);
  const [items, setItems] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let ignore = false;
    api(`/api/admin/catalog/categories/${categoryId}`)
      .then((data) => {
        if (ignore) return;
        setCategory(data.category);
        setItems(data.items);
      })
      .catch((err) => {
        if (!ignore) setLoadError(err.message);
      });
    return () => {
      ignore = true;
    };
  }, [categoryId]);

  // Each change shows one message (or error) at the top.
  function showResult(text) {
    setError("");
    setMessage(text);
  }
  function showError(err) {
    setMessage("");
    setError(err.message);
  }

  async function move(item, direction) {
    try {
      const data = await api(`/api/admin/catalog/items/${item.id}/move`, {
        method: "POST",
        body: { direction },
      });
      setItems(data.items); // the whole list, in its new order
      showResult("");
    } catch (err) {
      showError(err);
    }
  }

  async function setActive(item, active) {
    try {
      const data = await api(`/api/admin/catalog/items/${item.id}`, {
        method: "PATCH",
        body: { active },
      });
      setItems((list) => list.map((i) => (i.id === item.id ? data.item : i)));
      showResult(
        active
          ? `${item.name} is back in the catalog.`
          : `${item.name} is hidden. Nothing was deleted.`
      );
    } catch (err) {
      showError(err);
    }
  }

  if (loadError) {
    return (
      <div>
        <p className="error-message">{loadError}</p>
        <Link to="/admin/catalog">Back to the catalog editor</Link>
      </div>
    );
  }
  if (!items) return <p>Loading items...</p>;

  return (
    <div>
      <p className="breadcrumbs">
        <Link to="/admin/catalog">Catalog editor</Link> › {category.name}
      </p>
      <h2>
        {category.name} {!category.active && <span className="status-badge">Hidden</span>}
      </h2>
      {category.active ? (
        <p className="hint advice-intro">
          The items in {category.name}, in the order customers see them. Open an item to rename it,
          move it to another category, give it a picture and edit its sizes. An item shows in the
          catalog once it has at least one size.
        </p>
      ) : (
        <p className="info-message">
          This category is hidden, so customers don't see any of these items. Show it again on the{" "}
          <Link to="/admin/catalog">catalog editor</Link> page.
        </p>
      )}

      <AddItemForm
        category={category}
        onAdded={(item) => {
          setItems((list) => [...list, item]);
          showResult(`${item.name} was added. Open it to add its sizes.`);
        }}
      />

      {message && <p className="success-message">{message}</p>}
      {error && <p className="error-message">{error}</p>}

      {items.length === 0 ? (
        <p>No items in this category yet.</p>
      ) : (
        <ul className="order-list">
          {items.map((item, i) => (
            <li key={item.id}>
              <ItemRow
                item={item}
                isFirst={i === 0}
                isLast={i === items.length - 1}
                onMove={(direction) => move(item, direction)}
                onSetActive={(active) => setActive(item, active)}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// "Add an item" box and Add. The new item goes to the end of the category.
function AddItemForm({ category, onAdded }) {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!name.trim()) return setError("Please enter an item name.");

    setSaving(true);
    try {
      const data = await api("/api/admin/catalog/items", {
        method: "POST",
        body: { category_id: category.id, name },
      });
      setName("");
      onAdded(data.item);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="account-section language-add" onSubmit={handleSubmit}>
      <div className="form-group">
        <label htmlFor="new-item">Add an item to {category.name}</label>
        <div className="language-add-row">
          <input
            id="new-item"
            type="text"
            maxLength={MAX_NAME}
            placeholder="e.g. PVC Ball Valve, Slip x Slip"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Adding..." : "Add"}
          </button>
        </div>
      </div>
      {error && <p className="error-message">{error}</p>}
    </form>
  );
}

// How many sizes an item has, and how many customers can pick.
function sizeSummary(item) {
  if (item.variant_count === 0) return "No sizes yet";
  const sizes = item.variant_count === 1 ? "1 size" : `${item.variant_count} sizes`;
  if (item.active_variant_count === item.variant_count) return sizes;
  return `${sizes}, ${item.active_variant_count} shown`;
}

// One item: a small picture (if it has one), its name (a link to its page),
// badges, its sizes, and its buttons.
function ItemRow({ item, isFirst, isLast, onMove, onSetActive }) {
  // Customers don't see an item with no sizes they can pick.
  const noSizes = item.active && item.active_variant_count === 0;

  return (
    <div className={item.active ? "account-section language-row" : "account-section language-row hidden-language"}>
      <MoveButtons name={item.name} isFirst={isFirst} isLast={isLast} onMove={onMove} />

      {item.image_file ? (
        <img className="catalog-thumb" src={`/images/items/${item.image_file}`} alt="" />
      ) : (
        <div className="catalog-thumb catalog-thumb-missing" aria-hidden="true" />
      )}

      <div className="language-info">
        <Link to={`/admin/catalog/items/${item.id}`} className="language-name catalog-link">
          {item.name}
        </Link>
        {!item.active && <span className="status-badge">Hidden</span>}
        {noSizes && <span className="status-badge">Not in the catalog</span>}
        <span className="hint">{sizeSummary(item)}</span>
      </div>

      <div className="language-actions">
        <Link to={`/admin/catalog/items/${item.id}`} className="btn btn-primary btn-small">
          Edit
        </Link>
        <button
          type="button"
          className="btn btn-secondary btn-small"
          onClick={() => onSetActive(!item.active)}
        >
          {item.active ? "Hide" : "Show"}
        </button>
      </div>
    </div>
  );
}

export default AdminCatalogCategory;
