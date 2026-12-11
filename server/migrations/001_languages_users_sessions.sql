-- Languages, user accounts, and login sessions.

-- Languages a customer can choose as their preferred language.
-- "No preference" is not a row: it is stored as users.language_id = NULL.
CREATE TABLE languages (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL UNIQUE,
  active      BOOLEAN NOT NULL DEFAULT TRUE,   -- admins hide a language instead of deleting it
  sort_order  INTEGER NOT NULL DEFAULT 0
);

INSERT INTO languages (name, sort_order) VALUES
  ('English', 1),
  ('Spanish', 2);

-- Every account: customers (self-registered accounts are personal customers), employees, and admins.
-- A visitor who isn't logged in is a "guest" in the app, but that is not a stored role.
CREATE TABLE users (
  id             SERIAL PRIMARY KEY,
  username       TEXT NOT NULL UNIQUE,
  email          TEXT UNIQUE,                       -- optional
  phone          TEXT NOT NULL                      -- required: exactly 10 digits, US number
                 CHECK (phone ~ '^[0-9]{10}$'),
  password_hash  TEXT NOT NULL,                     -- bcrypt hash, never the plain password
  role           TEXT NOT NULL DEFAULT 'customer'
                 CHECK (role IN ('customer', 'employee', 'admin')),
  account_type   TEXT
                 CHECK (account_type IN ('city', 'business', 'personal')),
  language_id    INTEGER REFERENCES languages(id) ON DELETE SET NULL,
  active         BOOLEAN NOT NULL DEFAULT TRUE,     -- deactivated accounts can't log in
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- Customers must have an account type; other roles may leave it empty.
  CONSTRAINT customer_has_account_type
    CHECK (role <> 'customer' OR account_type IS NOT NULL)
);

-- One row per logged-in browser. The random session_id is stored in an HTTP-only cookie.
CREATE TABLE sessions (
  id          SERIAL PRIMARY KEY,
  session_id  TEXT NOT NULL UNIQUE,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at  TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '7 days'   -- matches the cookie's maxAge
);

CREATE INDEX sessions_user_id_idx ON sessions (user_id);
