import { useState, useEffect } from "react";
import { Link } from "react-router";
import { api } from "../utils/api";
import AdminOnly from "../components/AdminOnly";
import MoveButtons from "../components/MoveButtons";
import RenameForm from "../components/RenameForm";

// Longest category name (the same as the server and migration 011).
const MAX_NAME = 50;

// /admin/catalog: the first page of the catalog editor (navbar Admin menu →
// Catalog). Admins add a category (it goes to the end), rename one, move it up
// or down, and hide it or show it again. A hidden category hides everything in
// it from customers; nothing is ever deleted, since old orders point to its
// items. Each category opens its items (/admin/catalog/:categoryId). The
// server checks all of this too.
function AdminCatalog() {
  return (
    <AdminOnly message="Only admins can edit the catalog.">
      <CategoriesPage />
    </AdminOnly>
  );
}

function CategoriesPage() {
  const [categories, setCategories] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let ignore = false;
    api("/api/admin/catalog/categories")
      .then((data) => {
        if (!ignore) setCategories(data.categories);
      })
      .catch((err) => {
        if (!ignore) setLoadError(err.message);
      });
    return () => {
      ignore = true;
    };
  }, []);

  // Each change shows one message (or error) at the top.
  function showResult(text) {
    setError("");
    setMessage(text);
  }
  function showError(err) {
    setMessage("");
    setError(err.message);
  }

  // Replaces one category in the list with the server's new copy of it.
  function replaceCategory(updated) {
    setCategories((list) => list.map((c) => (c.id === updated.id ? updated : c)));
  }

  async function move(category, direction) {
    try {
      const data = await api(`/api/admin/catalog/categories/${category.id}/move`, {
        method: "POST",
        body: { direction },
      });
      setCategories(data.categories); // the whole list, in its new order
      showResult("");
    } catch (err) {
      showError(err);
    }
  }

  async function setActive(category, active) {
    try {
      const data = await api(`/api/admin/catalog/categories/${category.id}`, {
        method: "PATCH",
        body: { active },
      });
      replaceCategory(data.category);
      showResult(
        active
          ? `${category.name} is back in the catalog.`
          : `${category.name} is hidden, with everything in it. Nothing was deleted.`
      );
    } catch (err) {
      showError(err);
    }
  }

  async function rename(category, name) {
    // Errors are thrown to RenameForm, which shows them under its box.
    const data = await api(`/api/admin/catalog/categories/${category.id}`, {
      method: "PATCH",
      body: { name },
    });
    replaceCategory(data.category);
    showResult(`Renamed to ${data.category.name}.`);
  }

  if (loadError) return <p className="error-message">{loadError}</p>;
  if (!categories) return <p>Loading the catalog...</p>;

  return (
    <div>
      <h2>Catalog</h2>
      <p className="hint advice-intro">
        The catalog's categories, in the order customers see them. Open one to edit its items
        and their sizes. Hiding a category hides everything in it; nothing is ever deleted.
      </p>

      <AddCategoryForm
        onAdded={(category) => {
          setCategories((list) => [...list, category]);
          showResult(`${category.name} was added. Open it to add items.`);
        }}
      />

      {message && <p className="success-message">{message}</p>}
      {error && <p className="error-message">{error}</p>}

      {categories.length === 0 ? (
        <p>No categories yet.</p>
      ) : (
        <ul className="order-list">
          {categories.map((category, i) => (
            <li key={category.id}>
              <CategoryRow
                category={category}
                isFirst={i === 0}
                isLast={i === categories.length - 1}
                onMove={(direction) => move(category, direction)}
                onSetActive={(active) => setActive(category, active)}
                onRename={(name) => rename(category, name)}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// "Add a category" box and Add. The new category goes to the end of the list.
function AddCategoryForm({ onAdded }) {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!name.trim()) return setError("Please enter a category name.");

    setSaving(true);
    try {
      const data = await api("/api/admin/catalog/categories", { method: "POST", body: { name } });
      setName("");
      onAdded(data.category);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="account-section language-add" onSubmit={handleSubmit}>
      <div className="form-group">
        <label htmlFor="new-category">Add a category</label>
        <div className="language-add-row">
          <input
            id="new-category"
            type="text"
            maxLength={MAX_NAME}
            placeholder="e.g. Valves"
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

// One category: its name (a link to its items, or a rename box), whether it's
// hidden, how many items it has, and its buttons.
function CategoryRow({ category, isFirst, isLast, onMove, onSetActive, onRename }) {
  const [renaming, setRenaming] = useState(false);
  const items = category.item_count === 1 ? "1 item" : `${category.item_count} items`;

  return (
    <div className={category.active ? "account-section language-row" : "account-section language-row hidden-language"}>
      <MoveButtons name={category.name} isFirst={isFirst} isLast={isLast} onMove={onMove} />

      <div className="language-info">
        {renaming ? (
          <RenameForm
            id={`rename-category-${category.id}`}
            label={`New name for ${category.name}`}
            value={category.name}
            maxLength={MAX_NAME}
            onSave={async (name) => {
              await onRename(name);
              setRenaming(false);
            }}
            onCancel={() => setRenaming(false)}
          />
        ) : (
          <>
            <Link to={`/admin/catalog/${category.id}`} className="language-name catalog-link">
              {category.name}
            </Link>
            {!category.active && <span className="status-badge">Hidden</span>}
            <span className="hint">{items}</span>
          </>
        )}
      </div>

      {!renaming && (
        <div className="language-actions">
          <Link to={`/admin/catalog/${category.id}`} className="btn btn-primary btn-small">
            Items
          </Link>
          <button type="button" className="btn btn-secondary btn-small" onClick={() => setRenaming(true)}>
            Rename
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={() => onSetActive(!category.active)}
          >
            {category.active ? "Hide" : "Show"}
          </button>
        </div>
      )}
    </div>
  );
}

export default AdminCatalog;
