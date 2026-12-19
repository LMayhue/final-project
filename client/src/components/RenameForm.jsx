import { useState } from "react";

// A rename box with Save and Cancel, shown in place of a name (the catalog
// editor pages).
//   id:        a unique id for the text box
//   label:     the box's label ("New name for Pipe")
//   value:     the current name, filled in to start
//   maxLength: the longest name allowed
//   onSave:    async (newName) => ...: sends the change; if it throws, its
//              message is shown under the box and the box stays open
//   onCancel:  closes the box
function RenameForm({ id, label, value, maxLength, onSave, onCancel }) {
  const [name, setName] = useState(value);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!name.trim()) return setError("Please enter a name.");

    setSaving(true);
    try {
      await onSave(name);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <form className="language-rename" onSubmit={handleSubmit}>
      <label htmlFor={id} className="hint">
        {label}
      </label>
      <div className="language-add-row">
        <input
          id={id}
          type="text"
          maxLength={maxLength}
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
        />
        <button type="submit" className="btn btn-primary btn-small" disabled={saving}>
          {saving ? "Saving..." : "Save"}
        </button>
        <button type="button" className="btn btn-secondary btn-small" onClick={onCancel} disabled={saving}>
          Cancel
        </button>
      </div>
      {error && <p className="error-message">{error}</p>}
    </form>
  );
}

export default RenameForm;
