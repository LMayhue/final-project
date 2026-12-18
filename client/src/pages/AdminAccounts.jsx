import { useState, useEffect } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router";
import { useApiData } from "../hooks/useApiData";
import AdminOnly from "../components/AdminOnly";
import AccountCard from "../components/AccountCard";

// /admin/accounts: every account, for admins, sorted by username. Search and
// the two filters live in the URL (?q=smith&role=customer&active=false), so
// going back from an account's page returns to the same list.
function AdminAccounts() {
  return (
    <AdminOnly>
      <AccountList />
    </AdminOnly>
  );
}

function AccountList() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  // The URL's parameters have the same names as the API's (q, role, active),
  // so they're passed straight through. When they change, the path changes
  // and useApiData loads the list again.
  const { data, error, loading } = useApiData(`/api/admin/users?${searchParams}`);

  // What's typed in the search box. It's only used when the form is sent,
  // so the list doesn't reload on every letter.
  const [searchText, setSearchText] = useState(searchParams.get("q") || "");

  // A message passed from another page, e.g. after deleting an account. It's
  // kept in this state and cleared from the browser's history entry (keeping
  // the URL's filters), so reloading the page doesn't show it again.
  const [message, setMessage] = useState(location.state?.message || "");
  useEffect(() => {
    if (location.state?.message) {
      navigate(
        { pathname: location.pathname, search: location.search },
        { replace: true, state: null }
      );
    }
  }, [location, navigate]);

  // Changes one parameter in the URL ("" removes it), keeping the others.
  // The message is about the page as it was, so changing a filter hides it.
  function setFilter(name, value) {
    setMessage("");
    const next = new URLSearchParams(searchParams);
    if (value) next.set(name, value);
    else next.delete(name);
    setSearchParams(next, { replace: true });
  }

  function handleSearch(e) {
    e.preventDefault();
    setFilter("q", searchText.trim());
  }

  return (
    <div>
      <div className="account-list-heading">
        <h2>Accounts</h2>
        <Link to="/admin/accounts/new" className="btn btn-primary">
          New account
        </Link>
      </div>

      {message && <p className="success-message">{message}</p>}

      <form className="account-filters" onSubmit={handleSearch}>
        <div className="form-group account-search">
          <label htmlFor="account-search">Search</label>
          <input
            id="account-search"
            type="search"
            placeholder="Username, email or phone"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
          />
        </div>
        <div className="form-group">
          <label htmlFor="role-filter">Role</label>
          <select
            id="role-filter"
            value={searchParams.get("role") || ""}
            onChange={(e) => setFilter("role", e.target.value)}
          >
            <option value="">All roles</option>
            <option value="customer">Customers</option>
            <option value="employee">Employees</option>
            <option value="admin">Admins</option>
          </select>
        </div>
        <div className="form-group">
          <label htmlFor="active-filter">Status</label>
          <select
            id="active-filter"
            value={searchParams.get("active") || ""}
            onChange={(e) => setFilter("active", e.target.value)}
          >
            <option value="">All accounts</option>
            <option value="true">Active</option>
            <option value="false">Deactivated</option>
          </select>
        </div>
        <button type="submit" className="btn btn-secondary">
          Search
        </button>
      </form>

      {loading && <p>Loading accounts...</p>}
      {error && <p className="error-message">{error}</p>}
      {data && <AccountResults users={data.users} />}
    </div>
  );
}

function AccountResults({ users }) {
  if (users.length === 0) {
    return <p className="info-message">No accounts match.</p>;
  }

  return (
    <>
      <p className="hint">{users.length === 1 ? "1 account" : `${users.length} accounts`}</p>
      <ul className="account-list">
        {users.map((account) => (
          <li key={account.id}>
            <AccountCard account={account} />
          </li>
        ))}
      </ul>
    </>
  );
}

export default AdminAccounts;
