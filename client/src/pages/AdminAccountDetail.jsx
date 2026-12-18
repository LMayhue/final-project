import { useState, useEffect } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { useAuth } from "../hooks/useAuth";
import { api } from "../utils/api";
import { accountToForm, formToRequest, passwordProblem, roleLabel } from "../utils/accounts";
import { formatDateTime } from "../utils/dates";
import AdminOnly from "../components/AdminOnly";
import AccountFields from "../components/AccountFields";
import NewPasswordFields from "../components/NewPasswordFields";
import ConfirmDialog from "../components/ConfirmDialog";

// /admin/accounts/:userId: one account, for admins. Three sections:
//   Details   - edit phone, email, role, account type and language
//   Password  - set a new password (logs the account out everywhere)
//   Access    - deactivate or reactivate, and delete (each asks once more in
//               a dialog; the server also refuses without { confirm: true })
// On their own account an admin can't change the role, deactivate or delete.
function AdminAccountDetail() {
  return (
    <AdminOnly>
      <AccountPage />
    </AdminOnly>
  );
}

function AccountPage() {
  const { userId } = useParams();
  const location = useLocation();
  const { user: me } = useAuth();
  const [account, setAccount] = useState(null);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    // Ignore a late answer if the page moved on to another account first.
    let ignore = false;
    setAccount(null);
    setLoadError("");
    api(`/api/admin/users/${userId}`)
      .then((data) => {
        if (!ignore) setAccount(data.user);
      })
      .catch((err) => {
        if (!ignore) setLoadError(err.message);
      });
    return () => {
      ignore = true;
    };
  }, [userId]);

  if (loadError) {
    return (
      <div>
        <p className="error-message">{loadError}</p>
        <p>
          Back to <Link to="/admin/accounts">Accounts</Link>
        </p>
      </div>
    );
  }
  if (!account) return <p>Loading the account...</p>;

  const isMe = account.id === me.id;
  // A message passed from another page, e.g. "Created the account ...".
  const message = location.state?.message;

  return (
    <div className="account-page">
      <p className="breadcrumbs">
        <Link to="/admin/accounts">Accounts</Link> › {account.username}
      </p>
      <div className="account-heading">
        <h2>{account.username}</h2>
        <span className="badges">
          {!account.active && (
            <span className="status-badge badge-deactivated">Deactivated</span>
          )}
          <span className={`status-badge role-badge-${account.role}`}>
            {roleLabel(account)}
          </span>
        </span>
      </div>

      {message && <p className="success-message">{message}</p>}

      <dl className="account-facts">
        <div>
          <dt>Created</dt>
          <dd>{formatDateTime(account.created_at)}</dd>
        </div>
        <div>
          <dt>Orders</dt>
          <dd>{account.order_count}</dd>
        </div>
        <div>
          <dt>Can log in</dt>
          <dd>{account.active ? "Yes" : "No (deactivated)"}</dd>
        </div>
      </dl>

      {/* key: start the forms fresh for each account. */}
      <DetailsSection key={`details-${account.id}`} account={account} isMe={isMe} onSaved={setAccount} />
      <PasswordSection key={`password-${account.id}`} account={account} isMe={isMe} />
      <AccessSection account={account} isMe={isMe} onChanged={setAccount} />
    </div>
  );
}

// Phone, email, role, account type and language. Save sends them all.
function DetailsSection({ account, isMe, onSaved }) {
  const [form, setForm] = useState(() => accountToForm(account));
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  function updateField(field, value) {
    setForm({ ...form, [field]: value });
    setMessage(""); // "Saved." no longer describes what's in the form
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    setSaving(true);
    try {
      const data = await api(`/api/admin/users/${account.id}`, {
        method: "PATCH",
        body: formToRequest(form),
      });
      onSaved(data.user);
      setForm(accountToForm(data.user)); // e.g. shows the phone as the server saved it
      setMessage("Saved.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="account-section" onSubmit={handleSubmit}>
      <h3>Details</h3>
      <AccountFields
        values={form}
        onChange={updateField}
        lockRole={isMe}
        currentLanguage={{ id: account.language_id, name: account.language }}
      />
      {error && <p className="error-message">{error}</p>}
      {message && <p className="success-message">{message}</p>}
      <button type="submit" className="btn btn-primary" disabled={saving}>
        {saving ? "Saving..." : "Save changes"}
      </button>
    </form>
  );
}

// For a customer who forgot their password: the admin types a new one and
// tells them. The account is logged out on every device.
function PasswordSection({ account, isMe }) {
  const { setUser, setLoginMessage } = useAuth();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setMessage("");

    const problem = passwordProblem(password, confirm);
    if (problem) return setError(problem);

    setSaving(true);
    try {
      await api(`/api/admin/users/${account.id}/password`, {
        method: "POST",
        body: { password },
      });
      if (isMe) {
        // The server just logged this account out everywhere, this browser
        // included. Forgetting the user here sends the admin to the login
        // page, which brings them back to this page afterwards.
        setLoginMessage("Your password was changed. Please log in with your new password.");
        setUser(null);
        return;
      }
      setPassword("");
      setConfirm("");
      setMessage(
        `Password changed. ${account.username} has been logged out everywhere and must log in with the new password.`
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="account-section" onSubmit={handleSubmit}>
      <h3>Reset password</h3>
      <p className="hint">
        {isMe
          ? "This is your own account: you'll be logged out and need to log in again with the new password."
          : `For when ${account.username} has forgotten their password. Tell them the new one; they'll be logged out on every device.`}
      </p>
      <NewPasswordFields
        idPrefix="reset"
        password={password}
        confirm={confirm}
        onPasswordChange={setPassword}
        onConfirmChange={setConfirm}
      />
      {error && <p className="error-message">{error}</p>}
      {message && <p className="success-message">{message}</p>}
      <button type="submit" className="btn btn-primary" disabled={saving}>
        {saving ? "Saving..." : "Set new password"}
      </button>
    </form>
  );
}

// Deactivate / reactivate, and delete. Deactivating and deleting open the
// confirmation dialog; only its confirm button sends the request, with
// { confirm: true }. Reactivating is easy to undo, so it doesn't ask.
function AccessSection({ account, isMe, onChanged }) {
  const navigate = useNavigate();
  // Which action the dialog is asking about: "deactivate", "delete" or null.
  const [confirming, setConfirming] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(""); // shown in the dialog
  const [pageError, setPageError] = useState(""); // shown in this section (reactivate)

  if (isMe) {
    return (
      <section className="account-section">
        <h3>Account access</h3>
        <p className="hint">You can't deactivate or delete your own account.</p>
      </section>
    );
  }

  function ask(action) {
    setError("");
    setConfirming(action);
  }

  async function confirmAction() {
    setBusy(true);
    setError("");
    try {
      if (confirming === "deactivate") {
        const data = await api(`/api/admin/users/${account.id}/deactivate`, {
          method: "POST",
          body: { confirm: true },
        });
        onChanged(data.user);
        setConfirming(null);
        setBusy(false);
      } else {
        const data = await api(`/api/admin/users/${account.id}`, {
          method: "DELETE",
          body: { confirm: true },
        });
        // The account is gone, so go back to the list and say what happened.
        navigate("/admin/accounts", { state: { message: data.message } });
      }
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  async function reactivate() {
    setBusy(true);
    setPageError("");
    try {
      const data = await api(`/api/admin/users/${account.id}/reactivate`, { method: "POST" });
      onChanged(data.user);
    } catch (err) {
      setPageError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const orders =
    account.order_count === 0
      ? "They have no orders."
      : `This also deletes their ${account.order_count === 1 ? "order" : `${account.order_count} orders`}.`;

  const dialog =
    confirming === "deactivate"
      ? {
          title: `Deactivate ${account.username}?`,
          message: `${account.username} won't be able to log in and will be logged out everywhere. Their orders and details stay, and you can reactivate the account later.`,
          confirmLabel: "Deactivate",
        }
      : {
          title: `Delete ${account.username}?`,
          message: `${orders} Any questions and answers they posted on the Expert Advice board are deleted too. This can't be undone.`,
          confirmLabel: "Delete account",
        };

  return (
    <section className="account-section">
      <h3>Account access</h3>
      {pageError && <p className="error-message">{pageError}</p>}

      <div className="account-actions">
        {account.active ? (
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => ask("deactivate")}>
            Deactivate account
          </button>
        ) : (
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={reactivate}>
            Reactivate account
          </button>
        )}
        <button type="button" className="btn btn-danger" disabled={busy} onClick={() => ask("delete")}>
          Delete account
        </button>
      </div>
      <p className="hint">
        Deactivating stops the account logging in but keeps its orders and posts. Deleting
        removes the account, all of its orders, and its Expert Advice questions and answers.
      </p>

      <ConfirmDialog
        open={confirming !== null}
        title={dialog.title}
        message={dialog.message}
        confirmLabel={dialog.confirmLabel}
        busy={busy}
        error={error}
        onConfirm={confirmAction}
        onCancel={() => setConfirming(null)}
      />
    </section>
  );
}

export default AdminAccountDetail;
