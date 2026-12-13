-- In-site notifications (stretch feature).
-- A "new order" notice for staff creates one row per active employee/admin,
-- so each person has their own read/unread state.
CREATE TABLE notifications (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  order_id    INTEGER REFERENCES orders(id) ON DELETE CASCADE,
  message     TEXT NOT NULL,
  read_at     TIMESTAMPTZ,                       -- NULL = unread
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX notifications_user_id_idx ON notifications (user_id, read_at);
