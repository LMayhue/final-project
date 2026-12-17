import { createContext, useState, useEffect } from "react";
import { api, SESSION_ENDED } from "../utils/api";

export const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  // A message for the login page to show once, e.g. after a password change
  // logs the user out. Login shows it and then clears it.
  const [loginMessage, setLoginMessage] = useState("");

  // When the app first loads, ask the server who is logged in (from the
  // session cookie). user stays null for a guest, or if the request fails.
  // Until the answer arrives, loading is true and App shows "Loading...".
  useEffect(() => {
    api("/api/auth/me")
      .then((data) => setUser(data.user))
      .catch(() => {})
      .finally(() => setLoading(false));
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
    loginMessage,
    setLoginMessage,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

