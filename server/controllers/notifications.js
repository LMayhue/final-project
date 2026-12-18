import express from "express";
import { requireAuth } from "../middleware/auth.js";
import {
  listNotifications,
  countUnread,
  markRead,
  markAllRead,
} from "../models/notifications.js";
import { parseId } from "../utils/ids.js";

const router = express.Router();

// Mounted at /api/notifications: the logged-in user's own in-site notices
// (any role). Notices are created by server/notifications/notify.js when
// orders and Expert Advice answers change; these routes only read them and
// mark them read.
router.use(requireAuth);

// GET /api/notifications
// The user's 50 newest notices, newest first, and how many are unread:
// { notifications: [{ id, message, order_id, question_id, created_at, read }],
//   unread }
router.get("/", async (req, res) => {
  try {
    const notifications = await listNotifications(req.user.id);
    const unread = await countUnread(req.user.id);
    res.json({ notifications, unread });
  } catch (err) {
    console.error("List notifications error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// GET /api/notifications/unread-count
// Just { unread }: the number on the name menu, which the page asks for on
// every page change and once a minute.
router.get("/unread-count", async (req, res) => {
  try {
    res.json({ unread: await countUnread(req.user.id) });
  } catch (err) {
    console.error("Unread count error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// POST /api/notifications/:id/read
// Marks one of the user's own notices as read (reading it twice is fine).
// Someone else's notice is a 404, the same as a missing one. Returns the new
// { unread } count.
router.post("/:id/read", async (req, res) => {
  const notificationId = parseId(req.params.id);
  if (!notificationId) {
    return res.status(400).json({ error: "Invalid notification id." });
  }
  try {
    const found = await markRead(notificationId, req.user.id);
    if (!found) {
      return res.status(404).json({ error: "Notification not found." });
    }
    res.json({ unread: await countUnread(req.user.id) });
  } catch (err) {
    console.error("Mark notification read error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

// POST /api/notifications/read-all
// Marks all of the user's notices as read. Returns { marked, unread: 0 }.
router.post("/read-all", async (req, res) => {
  try {
    const marked = await markAllRead(req.user.id);
    res.json({ marked, unread: 0 });
  } catch (err) {
    console.error("Mark all notifications read error:", err);
    res.status(500).json({ error: "Server error." });
  }
});

export default router;
