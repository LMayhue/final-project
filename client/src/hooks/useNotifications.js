import { useContext } from "react";
import { NotificationContext } from "../contexts/NotificationContext";

// The unread notification count: { unread, setUnread }. See NotificationContext.
export function useNotifications() {
  return useContext(NotificationContext);
}
