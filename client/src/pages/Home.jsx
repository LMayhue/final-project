import { Link } from "react-router";
import { useAuth } from "../hooks/useAuth";
import { STORE } from "../storeInfo";
import logo from "../assets/logo.png";

// Home is public: anyone can see it, logged in or not.
// The buttons depend on who's logged in (user is null for a guest), so each
// role gets a quick way to what they usually came to do.
function Home() {
  const { user } = useAuth();
  const isStaff = user && (user.role === "employee" || user.role === "admin");

  return (
    <div className="home">
      <header className="home-header">
        <img src={logo} alt={STORE.name} className="home-logo" />
        <h2>{user ? `Welcome, ${user.username}!` : `Welcome to ${STORE.name}`}</h2>
        <p className="home-tagline">
          Order your plumbing and irrigation parts online, then pick them up at the
          store.
        </p>
      </header>

      <HomeActions user={user} />

      {/* Staff run the orders, so the "how it works" steps are for customers. */}
      {!isStaff && (
        <section className="home-section">
          <h3>How ordering works</h3>
          <ol className="home-steps">
            <li>
              <strong>Pick your parts.</strong> Browse the catalog, choose the exact
              sizes, and add them to your cart. Pipe can be cut to the length you need.
            </li>
            <li>
              <strong>Choose a pickup date.</strong> Send your order, and we'll have
              it pulled and ready when you arrive.
            </li>
            <li>
              <strong>Pay at pickup.</strong> There are no prices or payments online:
              you pay at the counter when you pick up.
            </li>
          </ol>
        </section>
      )}

      <section className="home-section store-details">
        <h3>Visit the store</h3>
        <div className="store-details-columns">
          <address>
            {STORE.street}
            <br />
            {STORE.cityStateZip}
            <br />
            <a href={STORE.phoneHref}>{STORE.phone}</a>
          </address>
          <table className="store-hours">
            <tbody>
              {STORE.hours.map((row) => (
                <tr key={row.days}>
                  <th scope="row">{row.days}</th>
                  <td>{row.time}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          <Link to="/contact">More contact details</Link>
        </p>
      </section>
    </div>
  );
}

// The main buttons, by role. The first one is the most common thing that
// role does, so it gets the primary (blue) style.
function HomeActions({ user }) {
  if (!user) {
    return (
      <div className="home-actions">
        <Link to="/catalog" className="btn btn-primary btn-large">
          Browse the catalog
        </Link>
        <Link to="/login" className="btn btn-secondary btn-large">
          Log in
        </Link>
        <Link to="/register" className="btn btn-secondary btn-large">
          Register
        </Link>
      </div>
    );
  }

  if (user.role === "customer") {
    return (
      <div className="home-actions">
        <Link to="/catalog" className="btn btn-primary btn-large">
          Browse the catalog
        </Link>
        <Link to="/cart" className="btn btn-secondary btn-large">
          View cart
        </Link>
        <Link to="/orders" className="btn btn-secondary btn-large">
          My orders
        </Link>
      </div>
    );
  }

  // Employees and admins.
  return (
    <div className="home-actions">
      <Link to="/queue" className="btn btn-primary btn-large">
        Order queue
      </Link>
      <Link to="/catalog" className="btn btn-secondary btn-large">
        Catalog
      </Link>
      {user.role === "admin" && (
        <Link to="/admin/accounts" className="btn btn-secondary btn-large">
          Manage accounts
        </Link>
      )}
    </div>
  );
}

export default Home;
