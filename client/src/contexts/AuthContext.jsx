import { createContext, useState, useEffect } from "react";
import { SESSION_ENDED } from "../utils/api";

export const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // On mount, check if the user is already logged in
  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((data) => {
        setUser(data.user);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  // When any API call gets a 401 (see utils/api.js), the login has ended on
  // the server, so forget the user here too.
  useEffect(() => {
    function handleSessionEnded() {
      setUser(null);
    }
    window.addEventListener(SESSION_ENDED, handleSessionEnded);
    // Stop listening if this component is ever removed.
    return () => window.removeEventListener(SESSION_ENDED, handleSessionEnded);
  }, []);

  const value = {
    user,
    setUser,
    loading,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

