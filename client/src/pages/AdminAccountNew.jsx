import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { api } from "../utils/api";
import { BLANK_ACCOUNT_FORM, formToRequest, passwordProblem } from "../utils/accounts";
import AdminOnly from "../components/AdminOnly";
import AccountFields from "../components/AccountFields";
import NewPasswordFields from "../components/NewPasswordFields";

// /admin/accounts/new: an admin creates an account with any role. This is the
// only way to make an employee or admin (Register always makes a personal
// customer). Usernames can't be changed later.
function AdminAccountNew() {
  return (
    <AdminOnly>
      <NewAccountForm />
    </AdminOnly>
  );
}

function NewAccountForm() {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [form, setForm] = useState(BLANK_ACCOUNT_FORM);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function updateField(field, value) {
    setForm({ ...form, [field]: value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    const problem = passwordProblem(password, confirm);
    if (problem) return setError(problem);

    setSubmitting(true);
    try {
      const data = await api("/api/admin/users", {
        method: "POST",
        body: { username, password, ...formToRequest(form) },
      });
      // Open the new account's page, with a message at the top.
      navigate(`/admin/accounts/${data.user.id}`, {
        state: { message: `Created the account ${data.user.username}.` },
      });
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  }

  return (
    <div className="account-page">
      <p className="breadcrumbs">
        <Link to="/admin/accounts">Accounts</Link> › New account
      </p>
      <h2>New account</h2>

      <form className="account-section" onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="new-username">Username</label>
          <input
            id="new-username"
            type="text"
            autoComplete="off"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
          <span className="hint">Usernames can't be changed later.</span>
        </div>

        <NewPasswordFields
          idPrefix="new"
          password={password}
          confirm={confirm}
          onPasswordChange={setPassword}
          onConfirmChange={setConfirm}
        />

        <AccountFields values={form} onChange={updateField} lockRole={false} />

        {error && <p className="error-message">{error}</p>}
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? "Creating..." : "Create account"}
        </button>
      </form>
    </div>
  );
}

export default AdminAccountNew;
