import { Link, NavLink, useNavigate } from "react-router";
import { useAuth } from "../hooks/useAuth";
import logo from "../assets/logo.png";

// Shown at the top of every page.
// NavLink adds the "active" class (and aria-current="page" for screen readers)
// to the link for the page you're on; index.css styles it.
function Navbar() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    navigate("/login");
  }

  return (
    <nav className="navbar">
      <div className="navbar-brand">
        <Link to="/">
          <img src={logo} alt="Logan's Plumbing Supply" className="navbar-logo" />
        </Link>
      </div>
      <div className="navbar-links">
        {/* "end" so Home is only active on "/" itself, not on every page under it. */}
        <NavLink to="/" end>
          Home
        </NavLink>
        {user ? (
          <>
            <span className="navbar-user">Hi, {user.username}</span>
            <button onClick={handleLogout} className="btn btn-logout">
              Logout
            </button>
          </>
        ) : (
          <>
            <NavLink to="/login">Login</NavLink>
            <NavLink to="/register">Register</NavLink>
          </>
        )}
      </div>
    </nav>
  );
}

export default Navbar;
