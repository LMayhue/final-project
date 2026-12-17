import { useEffect } from "react";
import { useNavigate, useLocation } from "react-router";
import { useAuth } from "./useAuth";

// For pages that need a logged-in user: sends guests to the login page, which
// brings them back here afterwards (the `from` navigation state).
// Returns the user (null while redirecting).
export function useRequireUser() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!loading && !user) {
      navigate("/login", { replace: true, state: { from: location.pathname } });
    }
  }, [user, loading, navigate, location.pathname]);

  return user;
}
