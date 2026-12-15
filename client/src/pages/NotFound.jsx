import { Link } from "react-router";

// Shown for any URL that doesn't match a route in App.jsx.
function NotFound() {
  return (
    <div className="page-message">
      <h2>Page not found</h2>
      <p>
        That page doesn't exist. Try the <Link to="/catalog">catalog</Link> or go{" "}
        <Link to="/">home</Link>.
      </p>
    </div>
  );
}

export default NotFound;
