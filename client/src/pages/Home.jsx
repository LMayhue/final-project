import { Link } from "react-router";
import { useAuth } from "../hooks/useAuth";
import logo from "../assets/logo.png";

// Home is public: anyone can see it, logged in or not.
// useAuth tells us who's logged in (user is null for a guest) without redirecting.
function Home() {
  const { user } = useAuth();

  return (
    <div style={{ textAlign: "center" }}>
      <h2>
        {user ? `Welcome, ${user.username}!` : "Welcome to Logan's Plumbing Supply"}
      </h2>
      <img src={logo} alt="Logan's Plumbing Supply" className="home-logo" />
      {!user && (
        <p>
          <Link to="/login">Log in</Link> or <Link to="/register">register</Link>{" "}
          to place an order.
        </p>
      )}
    </div>
  );
}

export default Home;
