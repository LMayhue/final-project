import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router";
import { useAuth } from "../hooks/useAuth";
import { api } from "../utils/api";
import logo from "../assets/logo.png";

// Shown at the top of every page. The links depend on who's logged in:
//   everyone:          Catalog, Contact
//   logged-in users:   Cart, My Orders, Profile, Log out
//   employees, admins: Order Queue
//   admins:            Accounts
//   guests:            Log in, Register
// Hiding a link doesn't protect a page: the server checks the role on every
// request.
//
// On narrow (phone) screens the links fold behind a "Menu" button; index.css
// hides them unless the menu is open. On wider screens they're always shown.
// NavLink adds the "active" class to the link for the page you're on.
function Navbar() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const isStaff = user && (user.role === "employee" || user.role === "admin");
  const isAdmin = user && user.role === "admin";

  function closeMenu() {
    setMenuOpen(false);
  }

  async function handleLogout() {
    closeMenu();
    try {
      await api("/api/auth/logout", { method: "POST" });
    } catch {
      // Even if the request failed, forget the user in this browser.
    }
    setUser(null);
    navigate("/login");
  }

  return (
    <nav className="navbar">
      <div className="navbar-top">
        <Link to="/" className="navbar-brand" onClick={closeMenu}>
          <img src={logo} alt="Logan's Plumbing Supply" className="navbar-logo" />
        </Link>
        <button
          type="button"
          className="btn navbar-menu-button"
          aria-expanded={menuOpen}
          aria-controls="navbar-links"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          {menuOpen ? "Close" : "Menu"}
        </button>
      </div>

      {/* Clicking any link closes the phone menu. */}
      <div
        id="navbar-links"
        className={menuOpen ? "navbar-links open" : "navbar-links"}
        onClick={(e) => {
          if (e.target.closest("a")) closeMenu();
        }}
      >
        <NavLink to="/catalog">Catalog</NavLink>
        {user && <NavLink to="/cart">Cart</NavLink>}
        {user && <NavLink to="/orders">My Orders</NavLink>}
        {isStaff && <NavLink to="/queue">Order Queue</NavLink>}
        {isAdmin && <NavLink to="/admin/accounts">Accounts</NavLink>}
        <NavLink to="/contact">Contact</NavLink>
        {user && <NavLink to="/profile">Profile</NavLink>}

        {user ? (
          <>
            <span className="navbar-user">Hi, {user.username}</span>
            <button type="button" onClick={handleLogout} className="btn btn-logout">
              Log out
            </button>
          </>
        ) : (
          <>
            <NavLink to="/login">Log in</NavLink>
            <NavLink to="/register">Register</NavLink>
          </>
        )}
      </div>
    </nav>
  );
}

export default Navbar;
