import { useState, useEffect } from "react";
import { Link, useParams } from "react-router";
import { api } from "../utils/api";
import AdminOnly from "../components/AdminOnly";
import MoveButtons from "../components/MoveButtons";
import RenameForm from "../components/RenameForm";

// The same limits the server enforces (migrations 011 and 012,
// server/utils/itemImages.js).
const MAX_ITEM_NAME = 100;
const MAX_LABEL = 100;
const MAX_LENGTH_LABEL = 50;
const MAX_PICTURE_BYTES = 5 * 1024 * 1024; // 5 MB
const PICTURE_TYPES = ["image/jpeg", "image/png", "image/webp"];

// /admin/catalog/items/:itemId: the catalog editor's third page, one item.
//   Details: rename it, move it to another category, hide or show it.
//   Picture: upload one (optional), replace it, or remove it.
//   Sizes:   add a size, change one, move one up or down, hide or show it.
//   Lengths: (pipe) the stock lengths every size comes in, like sizes, and
//            whether the item can also be cut to length.
// Nothing is deleted, since old orders point to items, sizes and lengths.
// The server checks everything again.
function AdminCatalogItem() {
  return (
    <AdminOnly message="Only admins can edit the catalog.">
      <ItemPage />
    </AdminOnly>
  );
}

function ItemPage() {
  const { itemId } = useParams();
  const [item, setItem] = useState(null);
  const [sizeCodes, setSizeCodes] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let ignore = false;
    // The item (with its sizes, lengths and the size codes), and every
    // category for the Category menu.
    Promise.all([api(`/api/admin/catalog/items/${itemId}`), api("/api/admin/catalog/categories")])
      .then(([itemData, categoryData]) => {
        if (ignore) return;
        setItem(itemData.item);
        setSizeCodes(itemData.size_codes);
        setCategories(categoryData.categories);
      })
      .catch((err) => {
        if (!ignore) setLoadError(err.message);
      });
    return () => {
      ignore = true;
    };
  }, [itemId]);

  if (loadError) {
    return (
      <div>
        <p className="error-message">{loadError}</p>
        <Link to="/admin/catalog">Back to the catalog editor</Link>
      </div>
    );
  }
  if (!item) return <p>Loading the item...</p>;

  // The item routes return the item without its sizes and lengths; keep the
  // ones we have.
  function updateItem(updated) {
    setItem((current) => ({ ...updated, variants: current.variants, lengths: current.lengths }));
  }
  function setLengths(lengths) {
    setItem((current) => ({ ...current, lengths }));
  }
  function setVariants(variants) {
    setItem((current) => ({
      ...current,
      variants,
      variant_count: variants.length,
      active_variant_count: variants.filter((v) => v.active).length,
    }));
  }

  return (
    <div className="account-page">
      <p className="breadcrumbs">
        <Link to="/admin/catalog">Catalog editor</Link> ›{" "}
        <Link to={`/admin/catalog/${item.category_id}`}>{item.category_name}</Link> › {item.name}
      </p>
      <div className="account-heading">
        <h2>{item.name}</h2>
        <span className="badges">
          {!item.active && <span className="status-badge">Hidden</span>}
        </span>
      </div>

      <CatalogStatus item={item} />

      <DetailsSection item={item} categories={categories} onSaved={updateItem} />
      <PictureSection item={item} onSaved={updateItem} />
      <SizesSection item={item} sizeCodes={sizeCodes} onChange={setVariants} />
      <LengthsSection item={item} onChange={setLengths} onItemSaved={updateItem} />
    </div>
  );
}

// Says whether customers can see the item, and if not, why.
function CatalogStatus({ item }) {
  if (!item.category_active) {
    return (
      <p className="info-message">
        Customers can't see this item: its category, {item.category_name}, is hidden.
      </p>
    );
  }
  if (!item.active) {
    return <p className="info-message">This item is hidden, so customers can't see it.</p>;
  }
  if (item.active_variant_count === 0) {
    return (
      <p className="info-message">
        Customers can't see this item yet: add a size below (or show a hidden one).
      </p>
    );
  }
  return (
    <p className="hint advice-intro">
      Customers see this item in {item.category_name}.{" "}
      <Link to={`/items/${item.id}`}>View it in the catalog</Link>
    </p>
  );
}

// ---------- Details ----------

// Name and category, saved together, plus Hide / Show.
function DetailsSection({ item, categories, onSaved }) {
  const [name, setName] = useState(item.name);
  const [categoryId, setCategoryId] = useState(String(item.category_id));
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    if (!name.trim()) return setError("Please enter an item name.");

    // Send only what changed.
    const body = {};
    if (name.trim() !== item.name) body.name = name;
    if (Number(categoryId) !== item.category_id) body.category_id = Number(categoryId);
    if (Object.keys(body).length === 0) return setMessage("Nothing to save.");

    setSaving(true);
    try {
      const data = await api(`/api/admin/catalog/items/${item.id}`, { method: "PATCH", body });
      onSaved(data.item);
      setName(data.item.name);
      setMessage(
        body.category_id ? `Saved. ${data.item.name} is now in ${data.item.category_name}.` : "Saved."
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function setActive(active) {
    setError("");
    setMessage("");
    try {
      const data = await api(`/api/admin/catalog/items/${item.id}`, {
        method: "PATCH",
        body: { active },
      });
      onSaved(data.item);
      setMessage(active ? "The item is shown again." : "The item is hidden. Nothing was deleted.");
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <form className="account-section" onSubmit={handleSubmit}>
      <h3>Details</h3>
      <div className="form-row">
        <div className="form-group">
          <label htmlFor="item-name">Name</label>
          <input
            id="item-name"
            type="text"
            maxLength={MAX_ITEM_NAME}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div className="form-group">
          <label htmlFor="item-category">Category</label>
          {/* Drawn once the categories have loaded, so the current one shows as selected. */}
          {categories.length > 0 && (
            <select id="item-category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                  {category.active ? "" : " (hidden)"}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>
      <p className="hint">
        A new name also shows on old orders. Moving the item puts it at the end of its new
        category.
      </p>
      {error && <p className="error-message">{error}</p>}
      {message && <p className="success-message">{message}</p>}
      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? "Saving..." : "Save details"}
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => setActive(!item.active)}>
          {item.active ? "Hide item" : "Show item"}
        </button>
      </div>
    </form>
  );
}

// ---------- Picture ----------

// The current picture (or "No picture yet"), a file picker with Upload, and
// Remove picture. Pictures are optional.
function PictureSection({ item, onSaved }) {
  const [file, setFile] = useState(null);
  const [inputKey, setInputKey] = useState(0); // changing it empties the file picker
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  // Checks the chosen file before sending it (the server checks again).
  function chooseFile(chosen) {
    setError("");
    setMessage("");
    setFile(null);
    if (!chosen) return;
    if (!PICTURE_TYPES.includes(chosen.type)) {
      return setError("Please choose a JPEG, PNG or WebP picture.");
    }
    if (chosen.size > MAX_PICTURE_BYTES) {
      return setError("That picture is too large. Pictures can be at most 5 MB.");
    }
    setFile(chosen);
  }

  async function upload(e) {
    e.preventDefault();
    if (!file) return setError("Choose a picture first.");
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const data = await api(`/api/admin/catalog/items/${item.id}/image`, { method: "PUT", file });
      onSaved(data.item);
      setFile(null);
      setInputKey((k) => k + 1);
      setMessage("Picture saved.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const data = await api(`/api/admin/catalog/items/${item.id}/image`, { method: "DELETE" });
      onSaved(data.item);
      setMessage("Picture removed. The item page shows \"No picture yet\" again.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="account-section" onSubmit={upload}>
      <h3>Picture</h3>
      <div className="catalog-picture">
        {item.image_file ? (
          <img className="item-image" src={`/images/items/${item.image_file}`} alt={item.name} />
        ) : (
          <div className="item-image item-image-missing">No picture yet</div>
        )}
        <div className="catalog-picture-form">
          <p className="hint">
            Optional. JPEG, PNG or WebP, at most 5 MB. Square pictures look best.
          </p>
          <div className="form-group">
            <label htmlFor="item-picture">{item.image_file ? "Replace the picture" : "Add a picture"}</label>
            <input
              key={inputKey}
              id="item-picture"
              type="file"
              accept={PICTURE_TYPES.join(",")}
              onChange={(e) => chooseFile(e.target.files[0])}
            />
          </div>
          {error && <p className="error-message">{error}</p>}
          {message && <p className="success-message">{message}</p>}
          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={busy || !file}>
              {busy && file ? "Uploading..." : "Upload"}
            </button>
            {item.image_file && (
              <button type="button" className="btn btn-secondary" disabled={busy} onClick={remove}>
                Remove picture
              </button>
            )}
          </div>
        </div>
      </div>
    </form>
  );
}

// ---------- Sizes ----------

// The label customers see, built from the picked size codes: '1"', or
// '1" x ½"' with a second size. Blank when no size is picked.
function buildLabel(sizeCodes, code1, code2) {
  const display = (code) => sizeCodes.find((s) => s.code === code)?.display;
  if (code1 === null) return "";
  return code2 === null ? display(code1) : `${display(code1)} x ${display(code2)}`;
}

// The store's size codes behind a size, for the list: "Code 3", "Codes 3 x 1",
// or "No size code" (glue, timers).
function sizeCodesText(variant) {
  if (variant.size_code_1 === null) return "No size code";
  if (variant.size_code_2 === null) return `Code ${variant.size_code_1}`;
  return `Codes ${variant.size_code_1} x ${variant.size_code_2}`;
}

function SizesSection({ item, sizeCodes, onChange }) {
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const variants = item.variants;

  function showResult(text) {
    setError("");
    setMessage(text);
  }
  function showError(err) {
    setMessage("");
    setError(err.message);
  }
  function replaceVariant(updated) {
    onChange(variants.map((v) => (v.id === updated.id ? updated : v)));
  }

  async function move(variant, direction) {
    try {
      const data = await api(`/api/admin/catalog/variants/${variant.id}/move`, {
        method: "POST",
        body: { direction },
      });
      onChange(data.variants);
      showResult("");
    } catch (err) {
      showError(err);
    }
  }

  async function setActive(variant, active) {
    try {
      const data = await api(`/api/admin/catalog/variants/${variant.id}`, {
        method: "PATCH",
        body: { active },
      });
      replaceVariant(data.variant);
      showResult(active ? `${variant.label} is shown again.` : `${variant.label} is hidden.`);
    } catch (err) {
      showError(err);
    }
  }

  return (
    <section className="account-section">
      <h3>Sizes</h3>
      <p className="hint">
        What customers pick when they order this item, in this order. Pick the sizes and the label
        fills in; you can still change it. Items like glue or timers just get a label.
      </p>

      {message && <p className="success-message">{message}</p>}
      {error && <p className="error-message">{error}</p>}

      {variants.length === 0 ? (
        <p>No sizes yet.</p>
      ) : (
        <ul className="catalog-sizes">
          {variants.map((variant, i) =>
            editingId === variant.id ? (
              <li key={variant.id}>
                <SizeForm
                  item={item}
                  sizeCodes={sizeCodes}
                  variant={variant}
                  onSaved={(saved) => {
                    replaceVariant(saved);
                    setEditingId(null);
                    showResult(`Saved ${saved.label}.`);
                  }}
                  onCancel={() => setEditingId(null)}
                />
              </li>
            ) : (
              <li key={variant.id} className={variant.active ? "language-row" : "language-row hidden-language"}>
                <MoveButtons
                  name={variant.label}
                  isFirst={i === 0}
                  isLast={i === variants.length - 1}
                  onMove={(direction) => move(variant, direction)}
                />
                <div className="language-info">
                  <strong className="language-name">{variant.label}</strong>
                  {!variant.active && <span className="status-badge">Hidden</span>}
                  <span className="hint">{sizeCodesText(variant)}</span>
                </div>
                <div className="language-actions">
                  <button
                    type="button"
                    className="btn btn-secondary btn-small"
                    onClick={() => {
                      setAdding(false);
                      setEditingId(variant.id);
                    }}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-small"
                    onClick={() => setActive(variant, !variant.active)}
                  >
                    {variant.active ? "Hide" : "Show"}
                  </button>
                </div>
              </li>
            )
          )}
        </ul>
      )}

      {adding ? (
        <SizeForm
          item={item}
          sizeCodes={sizeCodes}
          variant={null}
          onSaved={(saved) => {
            onChange([...variants, saved]);
            setAdding(false);
            showResult(`Added ${saved.label}.`);
          }}
          onCancel={() => setAdding(false)}
        />
      ) : (
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setEditingId(null);
            setAdding(true);
          }}
        >
          Add a size
        </button>
      )}
    </section>
  );
}

// The add / edit form for one size: Size 1, Size 2, the label (filled in
// from the sizes).
//   variant: the size being changed, or null when adding one
function SizeForm({ item, sizeCodes, variant, onSaved, onCancel }) {
  const [code1, setCode1] = useState(variant ? variant.size_code_1 : null);
  const [code2, setCode2] = useState(variant ? variant.size_code_2 : null);
  const [label, setLabel] = useState(variant ? variant.label : "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const idPrefix = variant ? `size-${variant.id}` : "new-size";

  // Picking a size fills in the label from the sizes.
  function pickSizes(newCode1, newCode2) {
    const second = newCode1 === null ? null : newCode2; // no Size 2 without Size 1
    setCode1(newCode1);
    setCode2(second);
    if (newCode1 !== null) setLabel(buildLabel(sizeCodes, newCode1, second));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!label.trim()) return setError("Please pick a size or type a label.");

    setSaving(true);
    try {
      const fields = {
        label,
        size_code_1: code1,
        size_code_2: code2,
      };
      const data = variant
        ? await api(`/api/admin/catalog/variants/${variant.id}`, { method: "PATCH", body: fields })
        : await api("/api/admin/catalog/variants", { method: "POST", body: { item_id: item.id, ...fields } });
      onSaved(data.variant);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <form className="catalog-size-form" onSubmit={handleSubmit}>
      <h4>{variant ? `Change ${variant.label}` : "New size"}</h4>
      <div className="form-row">
        <div className="form-group">
          <label htmlFor={`${idPrefix}-code1`}>Size 1</label>
          <SizeMenu
            id={`${idPrefix}-code1`}
            sizeCodes={sizeCodes}
            value={code1}
            onPick={(c) => pickSizes(c, code2)}
          />
        </div>
        <div className="form-group">
          <label htmlFor={`${idPrefix}-code2`}>Size 2 (optional)</label>
          <SizeMenu
            id={`${idPrefix}-code2`}
            sizeCodes={sizeCodes}
            value={code2}
            disabled={code1 === null}
            onPick={(c) => pickSizes(code1, c)}
          />
        </div>
      </div>
      <div className="form-group">
        <label htmlFor={`${idPrefix}-label`}>Label customers see</label>
        <input
          id={`${idPrefix}-label`}
          type="text"
          maxLength={MAX_LABEL}
          placeholder={'e.g. 1" x ½" or 6 Station'}
          value={label}
          onChange={(e) => setLabel(e.target.value)}
        />
      </div>
      {variant && <p className="hint">A new label also shows on old orders.</p>}
      {error && <p className="error-message">{error}</p>}
      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? "Saving..." : variant ? "Save size" : "Add size"}
        </button>
        <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={saving}>
          Cancel
        </button>
      </div>
    </form>
  );
}

// A size-code menu: "None", then every code as inches with the store's code
// ('1" (code 3)'). value is a code (a number) or null; onPick gets the same.
function SizeMenu({ id, sizeCodes, value, onPick, disabled }) {
  return (
    <select
      id={id}
      value={value === null ? "" : String(value)}
      disabled={disabled}
      onChange={(e) => onPick(e.target.value === "" ? null : Number(e.target.value))}
    >
      <option value="">None</option>
      {sizeCodes.map((s) => (
        <option key={s.code} value={String(s.code)}>
          {s.display} (code {s.code})
        </option>
      ))}
    </select>
  );
}

// ---------- Lengths ----------

// Pipe: the stock lengths the item comes in ("100 ft roll", "300 ft roll"),
// which every size comes in, and whether the store also cuts it to length.
// Items not sold by length (fittings, glue) leave this empty. Customers pick
// a size, then one of these in the item page's Length menu.
function LengthsSection({ item, onChange, onItemSaved }) {
  const [newLabel, setNewLabel] = useState("");
  const [renamingId, setRenamingId] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const lengths = item.lengths;

  function showResult(text) {
    setError("");
    setMessage(text);
  }
  function showError(err) {
    setMessage("");
    setError(err.message);
  }
  function replaceLength(updated) {
    onChange(lengths.map((l) => (l.id === updated.id ? updated : l)));
  }

  async function add(e) {
    e.preventDefault();
    if (!newLabel.trim()) return showError(new Error("Please type a length, like 100 ft roll."));
    setSaving(true);
    try {
      const data = await api("/api/admin/catalog/lengths", {
        method: "POST",
        body: { item_id: item.id, label: newLabel },
      });
      onChange([...lengths, data.length]);
      setNewLabel("");
      showResult(`Added ${data.length.label}.`);
    } catch (err) {
      showError(err);
    } finally {
      setSaving(false);
    }
  }

  async function rename(length, label) {
    // Errors are thrown to RenameForm, which shows them under its box.
    const data = await api(`/api/admin/catalog/lengths/${length.id}`, {
      method: "PATCH",
      body: { label },
    });
    replaceLength(data.length);
    setRenamingId(null);
    showResult(`Renamed to ${data.length.label}.`);
  }

  async function move(length, direction) {
    try {
      const data = await api(`/api/admin/catalog/lengths/${length.id}/move`, {
        method: "POST",
        body: { direction },
      });
      onChange(data.lengths);
      showResult("");
    } catch (err) {
      showError(err);
    }
  }

  async function setActive(length, active) {
    try {
      const data = await api(`/api/admin/catalog/lengths/${length.id}`, {
        method: "PATCH",
        body: { active },
      });
      replaceLength(data.length);
      showResult(active ? `${length.label} is shown again.` : `${length.label} is hidden.`);
    } catch (err) {
      showError(err);
    }
  }

  async function setCut(allowed) {
    try {
      const data = await api(`/api/admin/catalog/items/${item.id}`, {
        method: "PATCH",
        body: { allows_custom_length: allowed },
      });
      onItemSaved(data.item);
      showResult(
        allowed
          ? "Customers can now ask for a custom length."
          : "Customers can no longer ask for a custom length."
      );
    } catch (err) {
      showError(err);
    }
  }

  return (
    <section className="account-section">
      <h3>Lengths</h3>
      <p className="hint">
        For pipe: the lengths every size comes in, in the order customers see them. Leave this empty
        for things that aren't sold by length, like fittings or glue.
      </p>

      {message && <p className="success-message">{message}</p>}
      {error && <p className="error-message">{error}</p>}

      {lengths.length > 0 && (
        <ul className="catalog-sizes">
          {lengths.map((length, i) => (
            <li key={length.id} className={length.active ? "language-row" : "language-row hidden-language"}>
              <MoveButtons
                name={length.label}
                isFirst={i === 0}
                isLast={i === lengths.length - 1}
                onMove={(direction) => move(length, direction)}
              />
              <div className="language-info">
                {renamingId === length.id ? (
                  <RenameForm
                    id={`rename-length-${length.id}`}
                    label={`New name for ${length.label}`}
                    value={length.label}
                    maxLength={MAX_LENGTH_LABEL}
                    onSave={(label) => rename(length, label)}
                    onCancel={() => setRenamingId(null)}
                  />
                ) : (
                  <>
                    <strong className="language-name">{length.label}</strong>
                    {!length.active && <span className="status-badge">Hidden</span>}
                  </>
                )}
              </div>
              {renamingId !== length.id && (
                <div className="language-actions">
                  <button
                    type="button"
                    className="btn btn-secondary btn-small"
                    onClick={() => setRenamingId(length.id)}
                  >
                    Rename
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-small"
                    onClick={() => setActive(length, !length.active)}
                  >
                    {length.active ? "Hide" : "Show"}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <form className="language-add" onSubmit={add}>
        <div className="form-group">
          <label htmlFor="new-length">Add a length</label>
          <div className="language-add-row">
            <input
              id="new-length"
              type="text"
              maxLength={MAX_LENGTH_LABEL}
              placeholder="e.g. 100 ft roll or 20 ft stick"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
            />
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Adding..." : "Add"}
            </button>
          </div>
        </div>
      </form>

      <label className="checkbox-label">
        <input
          type="checkbox"
          checked={item.allows_custom_length}
          onChange={(e) => setCut(e.target.checked)}
        />
        Can be cut to length (customers can type a length in whole feet)
      </label>
      <p className="hint">
        A new name also shows on old orders. Hiding a length, or turning off cutting, makes cart lines
        that use it unavailable until they're removed.
      </p>
    </section>
  );
}

export default AdminCatalogItem;
