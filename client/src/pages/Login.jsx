import { useState, useEffect } from "react";
import { Link, Navigate, useLocation } from "react-router";
import { useAuth } from "../hooks/useAuth";
import { api } from "../utils/api";

function Login() {
  const { user, setUser, loginMessage, setLoginMessage } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const location = useLocation();

  // A one-time message left by another page, e.g. "Your password was
  // changed..." (see AuthContext). This page keeps its own copy and clears
  // the shared one, so it doesn't show again the next time /login opens.
  const [notice] = useState(loginMessage);
  useEffect(() => {
    if (loginMessage) setLoginMessage("");
  }, [loginMessage, setLoginMessage]);

  // The page to go back to after logging in. Links to /login pass it as
  // navigation state, e.g. <Link to="/login" state={{ from: "/items/4" }}>,
  // and so does useRequireUser. Without it, go home.
  const from = location.state?.from || "/";

  // Logged in (already, or just now in handleSubmit): go to that page.
  // <Navigate> redirects safely during render.
  if (user) {
    return <Navigate to={from} replace />;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const data = await api("/api/auth/login", {
        method: "POST",
        body: { username, password },
      });

      // Setting the user re-renders this page, and the check above sends them
      // on to `from`. (Calling navigate() here as well would race with that
      // check, and the check would win, always going home.)
      setUser(data.user);
    } catch (err) {
      // The server's message ("Invalid username or password."), or api()'s
      // message if the server couldn't be reached.
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="form-page">
      <h2>Login</h2>
      {notice && !error && <p className="success-message">{notice}</p>}
      {error && <p className="error-message">{error}</p>}
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="username">Username</label>
          <input
            id="username"
            type="text"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
        </div>
        <div className="form-group">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? "Logging in..." : "Login"}
        </button>
      </form>
      <p>
        {/* Pass `from` along, so registering also goes back to that page. */}
        Don't have an account?{" "}
        <Link to="/register" state={{ from }}>
          Register here
        </Link>
      </p>
    </div>
  );
}

export default Login;
