import { useState, useEffect } from "react";
import { api } from "../utils/api";
import AdminOnly from "../components/AdminOnly";

// Longest language name (the same as the server and migration 009).
const MAX_NAME = 50;

// /admin/languages: admins manage the languages accounts choose from (the
// menus on Profile and the account forms), reached from the navbar's Admin
// menu. Admins can add a language (it goes to the bottom), rename one, move
// it up or down the menus, and hide it or show it again. Hidden languages
// aren't offered any more, but accounts that chose one keep it, so a
// language is never deleted. The server checks all of this too.
function AdminLanguages() {
  return (
    <AdminOnly message="Only admins can manage languages.">
      <LanguagesPage />
    </AdminOnly>
  );
}

function LanguagesPage() {
  const [languages, setLanguages] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let ignore = false;
    api("/api/admin/languages")
      .then((data) => {
        if (!ignore) setLanguages(data.languages);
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

  // Replaces one language in the list with the server's new copy of it.
  function replaceLanguage(updated) {
    setLanguages((list) => list.map((l) => (l.id === updated.id ? updated : l)));
  }

  async function move(language, direction) {
    try {
      const data = await api(`/api/admin/languages/${language.id}/move`, {
        method: "POST",
        body: { direction },
      });
      setLanguages(data.languages); // the whole list, in its new order
      showResult("");
    } catch (err) {
      showError(err);
    }
  }

  async function setActive(language, active) {
    try {
      const data = await api(`/api/admin/languages/${language.id}`, {
        method: "PATCH",
        body: { active },
      });
      replaceLanguage(data.language);
      showResult(
        active
          ? `${language.name} is offered again.`
          : `${language.name} is hidden. Accounts that chose it keep it.`
      );
    } catch (err) {
      showError(err);
    }
  }

  if (loadError) return <p className="error-message">{loadError}</p>;
  if (!languages) return <p>Loading languages...</p>;

  return (
    <div>
      <h2>Languages</h2>
      <p className="hint advice-intro">
        Customers pick one of these on their profile, and staff see it on orders. The menus
        list them in this order, after "No preference".
      </p>

      <AddLanguageForm
        onAdded={(language) => {
          setLanguages((list) => [...list, language]);
          showResult(`${language.name} was added.`);
        }}
      />

      {message && <p className="success-message">{message}</p>}
      {error && <p className="error-message">{error}</p>}

      <ul className="order-list">
        {languages.map((language, i) => (
          <li key={language.id}>
            <LanguageRow
              language={language}
              isFirst={i === 0}
              isLast={i === languages.length - 1}
              onMove={(direction) => move(language, direction)}
              onSetActive={(active) => setActive(language, active)}
              onRenamed={(updated) => {
                replaceLanguage(updated);
                showResult(`Renamed to ${updated.name}.`);
              }}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

// "New language" box and Add. The new language goes to the bottom of the list.
function AddLanguageForm({ onAdded }) {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!name.trim()) return setError("Please enter a language name.");

    setSaving(true);
    try {
      const data = await api("/api/admin/languages", { method: "POST", body: { name } });
      setName("");
      onAdded(data.language);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="account-section language-add" onSubmit={handleSubmit}>
      <div className="form-group">
        <label htmlFor="new-language">Add a language</label>
        <div className="language-add-row">
          <input
            id="new-language"
            type="text"
            maxLength={MAX_NAME}
            placeholder="e.g. Vietnamese"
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

// One language: its name (or a rename box), whether it's hidden, how many
// accounts use it, and its buttons.
function LanguageRow({ language, isFirst, isLast, onMove, onSetActive, onRenamed }) {
  const [renaming, setRenaming] = useState(false);
  const accounts =
    language.account_count === 1 ? "1 account" : `${language.account_count} accounts`;

  return (
    <div className={language.active ? "account-section language-row" : "account-section language-row hidden-language"}>
      {/* Up and down, disabled at the ends of the list. */}
      <div className="language-move">
        <button
          type="button"
          className="btn btn-secondary btn-small"
          aria-label={`Move ${language.name} up`}
          title="Move up"
          disabled={isFirst}
          onClick={() => onMove("up")}
        >
          ▲
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-small"
          aria-label={`Move ${language.name} down`}
          title="Move down"
          disabled={isLast}
          onClick={() => onMove("down")}
        >
          ▼
        </button>
      </div>

      <div className="language-info">
        {renaming ? (
          <RenameForm
            language={language}
            onRenamed={(updated) => {
              setRenaming(false);
              onRenamed(updated);
            }}
            onCancel={() => setRenaming(false)}
          />
        ) : (
          <>
            <strong className="language-name">{language.name}</strong>
            {!language.active && <span className="status-badge">Hidden</span>}
            <span className="hint">Chosen by {accounts}</span>
          </>
        )}
      </div>

      {!renaming && (
        <div className="language-actions">
          <button type="button" className="btn btn-secondary btn-small" onClick={() => setRenaming(true)}>
            Rename
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={() => onSetActive(!language.active)}
          >
            {language.active ? "Hide" : "Show"}
          </button>
        </div>
      )}
    </div>
  );
}

// The rename box that replaces a language's name, with Save and Cancel.
function RenameForm({ language, onRenamed, onCancel }) {
  const [name, setName] = useState(language.name);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const inputId = `rename-language-${language.id}`;

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!name.trim()) return setError("Please enter a language name.");

    setSaving(true);
    try {
      const data = await api(`/api/admin/languages/${language.id}`, {
        method: "PATCH",
        body: { name },
      });
      onRenamed(data.language);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <form className="language-rename" onSubmit={handleSubmit}>
      <label htmlFor={inputId} className="hint">
        New name for {language.name}
      </label>
      <div className="language-add-row">
        <input
          id={inputId}
          type="text"
          maxLength={MAX_NAME}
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

export default AdminLanguages;
