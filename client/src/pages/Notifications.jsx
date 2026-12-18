import { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import { useRequireUser } from "../hooks/useRequireUser";
import { useNotifications } from "../hooks/useNotifications";
import { api } from "../utils/api";
import { formatDateTime } from "../utils/dates";

// /notifications: the logged-in user's notices (any role), newest first:
// order updates, new orders for staff, and answers to your Expert Advice
// questions. Unread ones are highlighted. Clicking one marks it read and
// opens the order or question it's about; "Mark all as read" clears the rest.
// Reached from the name menu, which shows the unread count.
function Notifications() {
  const user = useRequireUser();
  if (!user) return null; // being sent to the login page
  return <NotificationsPage />;
}

// The page a notice opens, or null if it isn't about anything.
function linkFor(notification) {
  if (notification.order_id) return `/orders/${notification.order_id}`;
  if (notification.question_id) return `/discussion/${notification.question_id}`;
  return null;
}

function NotificationsPage() {
  const navigate = useNavigate();
  const { setUnread } = useNotifications();
  const [notifications, setNotifications] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let ignore = false;
    api("/api/notifications")
      .then((data) => {
        if (ignore) return;
        setNotifications(data.notifications);
        setUnread(data.unread); // the name menu's count, fresh from the list
      })
      .catch((err) => {
        if (!ignore) setError(err.message);
      });
    return () => {
      ignore = true;
    };
  }, [setUnread]);

  // Marks one notice read (if it wasn't), then opens what it's about.
  async function openNotification(notification) {
    setError("");
    try {
      if (!notification.read) {
        const data = await api(`/api/notifications/${notification.id}/read`, { method: "POST" });
        setUnread(data.unread);
        setNotifications((list) =>
          list.map((n) => (n.id === notification.id ? { ...n, read: true } : n))
        );
      }
      const link = linkFor(notification);
      if (link) navigate(link);
    } catch (err) {
      setError(err.message);
    }
  }

  async function markAllRead() {
    setError("");
    try {
      const data = await api("/api/notifications/read-all", { method: "POST" });
      setUnread(data.unread);
      setNotifications((list) => list.map((n) => ({ ...n, read: true })));
    } catch (err) {
      setError(err.message);
    }
  }

  if (!notifications) {
    return error ? <p className="error-message">{error}</p> : <p>Loading notifications...</p>;
  }

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div>
      <div className="queue-heading">
        <h2>Notifications</h2>
        {unreadCount > 0 && (
          <button type="button" className="btn btn-secondary" onClick={markAllRead}>
            Mark all as read
          </button>
        )}
      </div>
      {error && <p className="error-message">{error}</p>}

      {notifications.length === 0 ? (
        <p className="info-message">
          No notifications yet. Updates about your orders show up here.
        </p>
      ) : (
        <ul className="order-list">
          {notifications.map((notification) => (
            <li key={notification.id}>
              {/* A button, so it works with the keyboard as well as a tap. */}
              <button
                type="button"
                className={notification.read ? "notification" : "notification unread"}
                onClick={() => openNotification(notification)}
              >
                {!notification.read && <span className="notification-dot" aria-label="Unread" />}
                <span className="notification-text">
                  <span className="notification-message">{notification.message}</span>
                  <span className="hint">{formatDateTime(notification.created_at)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="hint notification-note">Your 50 most recent notifications are shown.</p>
    </div>
  );
}

export default Notifications;
