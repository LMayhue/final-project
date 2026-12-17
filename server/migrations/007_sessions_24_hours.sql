-- Logins now last 24 hours instead of 7 days. New sessions get the new
-- default; this must match the cookie's maxAge in controllers/auth.js.
ALTER TABLE sessions ALTER COLUMN expires_at SET DEFAULT NOW() + INTERVAL '24 hours';

-- Sessions that already exist also end 24 hours after they started (or now,
-- if that time has passed). LEAST keeps an earlier expiry if there is one.
UPDATE sessions SET expires_at = LEAST(expires_at, created_at + INTERVAL '24 hours');
