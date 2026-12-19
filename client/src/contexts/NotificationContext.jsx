import { createContext, useState, useEffect, useCallback } from "react";
import { useLocation } from "react-router";
import { useAuth } from "../hooks/useAuth";
import { api } from "../utils/api";

export const NotificationContext = createContext();

// How often to ask the server for the unread count while a page stays open.
const CHECK_EVERY = 60 * 1000; // milliseconds: one minute

// Holds how many unread notifications the logged-in user has, for the count on
// the navbar's name menu. It asks the server (GET /api/notifications/
// unread-count) when someone logs in, whenever they move to another page, and
// once a minute, so a waiting employee sees a new order within a minute.
// The Notifications page also sets it right after marking notices read.
//
//   const { unread, setUnread } = useNotifications();
//
// unread is 0 for a guest and until the count has loaded.
export function NotificationProvider({ children }) {
  const { user } = useAuth();
  const location = useLocation();
  const [unread, setUnread] = useState(0);
  const userId = user ? user.id : null;

  // Asks the server for the count. useCallback keeps it the same function
  // between renders, so the effects below don't re-run for no reason.
  const checkUnread = useCallback(() => {
    if (!userId) return;
    api("/api/notifications/unread-count")
      .then((data) => setUnread(data.unread))
      .catch(() => {}); // keep showing the last count
  }, [userId]);

  // Someone else logged in, or logged out: forget the last person's count.
  useEffect(() => {
    setUnread(0);
  }, [userId]);

  // Load the count after logging in and on every page change.
  // (checkUnread changes when the user does, so this covers logging in too.)
  useEffect(() => {
    checkUnread();
  }, [location.pathname, checkUnread]);

  // Once a minute while logged in. clearInterval stops the timer when the
  // user logs out (or the page closes).
  useEffect(() => {
    if (!userId) return;
    const timer = setInterval(checkUnread, CHECK_EVERY);
    return () => clearInterval(timer);
  }, [userId, checkUnread]);

  return (
    <NotificationContext.Provider value={{ unread, setUnread }}>
      {children}
    </NotificationContext.Provider>
  );
}
