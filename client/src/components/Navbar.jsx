import { useState, useEffect, useRef } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router";
import { useAuth } from "../hooks/useAuth";
import { useCart } from "../hooks/useCart";
import { useNotifications } from "../hooks/useNotifications";
import { api } from "../utils/api";
import logoMark from "../assets/logo-mark.svg";

// Shown at the top of every page. The links depend on who's logged in:
//   everyone:          Catalog, Advice (the Expert Advice board), Contact
//   employees, admins: Order Queue
//   admins:            an "Admin" menu: Accounts, Languages, Catalog
//   logged-in users:   a cart icon with the number of lines in the cart, and
//                      their name, which opens a menu: Notifications,
//                      Settings (/profile), My Orders, Log out. A count on the
//                      name (and on the phone Menu button) shows how many
//                      notifications are unread.
//   guests:            Log in, Register
// Hiding a link doesn't protect a page: the server checks the role on every
// request.
//
// On narrow (phone) screens the links fold behind a "Menu" button; index.css
// hides them unless the menu is open. The cart icon stays in the top bar next
// to the Menu button, and "Admin" and the name become rows in the opened
// menu that show their items under them. On wider screens everything is in
// one row.
// NavLink adds the "active" class to the link for the page you're on.
function Navbar() {
  const { user, setUser } = useAuth();
  const { unread } = useNotifications();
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
        {/* Links to the home page. Wide screens show the store's name; narrow
            ones show the small elbow logo instead (index.css picks one). */}
        <Link to="/" className="navbar-brand" onClick={closeMenu}>
          <span className="navbar-brand-name">Logan's Plumbing</span>
          <img src={logoMark} alt="Logan's Plumbing" className="navbar-brand-mark" />
        </Link>
        <div className="navbar-top-right">
          {/* Phone screens only (index.css hides it on wider ones). */}
          {user && <CartLink className="cart-link-phone" onClick={closeMenu} />}
          <button
            type="button"
            className="btn navbar-menu-button"
            aria-expanded={menuOpen}
            aria-controls="navbar-links"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {menuOpen ? "Close" : "Menu"}
            {/* On phones the name menu is folded away, so the count shows
                here too (only while the menu is closed). */}
            {user && unread > 0 && !menuOpen && (
              <UnreadCount count={unread} className="unread-count-menu" />
            )}
          </button>
        </div>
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
        {/* "Advice" is short so the bar fits; the page's heading is "Expert Advice". */}
        <NavLink to="/discussion">Advice</NavLink>
        {isStaff && <NavLink to="/queue">Order Queue</NavLink>}
        {isAdmin && <AdminMenu />}
        <NavLink to="/contact">Contact</NavLink>

        {user ? (
          <div className="navbar-account">
            {/* Wider screens only; phones have the one in the top bar. */}
            <CartLink className="cart-link-wide" />
            <UserMenu username={user.username} onLogout={handleLogout} />
          </div>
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

// The cart icon, linking to /cart, with a small number for how many lines
// are in the cart (from CartContext). No number shows until it has loaded.
function CartLink({ className, onClick }) {
  const { cartCount } = useCart();
  const label =
    cartCount === null
      ? "Cart"
      : `Cart, ${cartCount} ${cartCount === 1 ? "item" : "items"}`;

  return (
    <NavLink
      to="/cart"
      className={`cart-link ${className}`}
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      {/* A shopping cart drawn with lines: the basket and handle, then two wheels. */}
      <svg
        className="cart-icon"
        viewBox="0 0 24 24"
        width="26"
        height="26"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M2 3h3l2.7 11.2a2 2 0 0 0 2 1.5h7.6a2 2 0 0 0 2-1.6L21 7H6" />
        <circle cx="9.5" cy="20" r="1.5" />
        <circle cx="17.5" cy="20" r="1.5" />
      </svg>
      {cartCount !== null && <span className="cart-count">{cartCount}</span>}
    </NavLink>
  );
}

// "Hi, AdminUser ▾": the name opens a menu with Notifications, Settings,
// My Orders and Log out. A copper count shows how many notifications are
// unread (none when there are none).
function UserMenu({ username, onLogout }) {
  const { unread } = useNotifications();
  return (
    <NavMenu
      id="user-menu-items"
      label={`Hi, ${username}`}
      badge={unread > 0 ? <UnreadCount count={unread} /> : null}
    >
      <NavLink to="/notifications">
        Notifications
        {unread > 0 && <span className="nav-menu-item-count">{unread}</span>}
      </NavLink>
      <NavLink to="/profile">Settings</NavLink>
      <NavLink to="/orders">My Orders</NavLink>
      <button type="button" className="nav-menu-logout" onClick={onLogout}>
        Log out
      </button>
    </NavMenu>
  );
}

// "Admin ▾" (admins only): a menu with the admin pages. New admin pages go
// here rather than in the navbar, which is full. It's highlighted on any
// /admin page, like the active link.
function AdminMenu() {
  const location = useLocation();
  return (
    <NavMenu
      id="admin-menu-items"
      label="Admin"
      active={location.pathname.startsWith("/admin")}
    >
      <NavLink to="/admin/accounts">Accounts</NavLink>
      <NavLink to="/admin/languages">Languages</NavLink>
      <NavLink to="/admin/catalog">Catalog</NavLink>
    </NavMenu>
  );
}

// The small copper unread count over a button's corner (the name menu, and
// the Menu button on phones). Screen readers hear "3 unread notifications".
function UnreadCount({ count, className = "" }) {
  return (
    <span className={`unread-count ${className}`} aria-label={`${count} unread notifications`}>
      {count > 99 ? "99+" : count}
    </span>
  );
}

// A navbar button that opens a small menu of links (children), used by the
// name menu and the Admin menu. It closes when you pick something, click
// anywhere else, or press Esc. On narrow screens the button is a row in the
// opened navbar menu, and clicking it shows or hides the items as rows under
// it (index.css).
//   id:     the items' element id (for aria-controls), unique per menu
//   active: highlights the button, like the link of the page you're on
//   badge:  something to show over the button's corner (the unread count)
function NavMenu({ id, label, active = false, badge = null, children }) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);
  const buttonRef = useRef(null);

  // While it's open, listen for a click outside it or the Esc key.
  useEffect(() => {
    if (!open) return;

    function handleClick(e) {
      if (!menuRef.current.contains(e.target)) setOpen(false);
    }
    function handleKey(e) {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current.focus(); // back to the name, for keyboard users
      }
    }
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    // Stop listening when it closes.
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  return (
    <div className="nav-menu" ref={menuRef}>
      <button
        ref={buttonRef}
        type="button"
        className={active ? "nav-menu-toggle active" : "nav-menu-toggle"}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
      >
        {label} <span aria-hidden="true">{open ? "▴" : "▾"}</span>
      </button>
      {/* Outside the button, which cuts off long names (overflow: hidden). */}
      {badge}

      {/* Picking any link or button in the menu closes it. */}
      <div
        id={id}
        className={open ? "nav-menu-items open" : "nav-menu-items"}
        onClick={(e) => {
          if (e.target.closest("a, button")) setOpen(false);
        }}
      >
        {children}
      </div>
    </div>
  );
}

export default Navbar;
