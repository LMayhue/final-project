# Logan's Plumbing Order Service

CS 2610 final project. Customers of Logan's Plumbing Supply build a parts order online and choose a pickup date, and employees use the site to get the order ready before the customer arrives. See [PROPOSAL.md](PROPOSAL.md) for the full project plan.

**Stack:** React (Vite, React Router) single-page app → Express JSON API → PostgreSQL. Express renders only the first page (`server/views/index.handlebars`), which loads the React app; React renders everything else.

> **Status:** The database schema is in place (see `server/migrations/`). Login, logout and registration work: registering creates a `customer` account with a `personal` account type, which only an admin can change to `business` or `city`. No other features are built yet. This README will be updated as features are built.

## Setup

**Prerequisites:** Node.js/npm and PostgreSQL (with the `psql` client) on your `PATH`.

1. Install packages:
   ```bash
   npm install
   ```
2. In `psql`, as a PostgreSQL superuser, create the database user and database:
   ```sql
   CREATE USER your_user WITH PASSWORD 'your_password';
   CREATE DATABASE your_db WITH OWNER your_user;
   ```
3. Copy `.env.example` to `.env` and fill in your database details:
   ```
   DATABASE_URL=postgres://your_user:your_password@localhost:5432/your_db
   PORT=3000
   VITE_ORIGIN=http://localhost:5173
   ```
4. Create the tables:
   ```bash
   npm run migrate
   ```

## Running the project

Run the two dev servers in **two separate terminals**:

```bash
npm run server-dev   # Express API + HTML page on port 3000
```

```bash
npm run client-dev   # Vite dev server for React on port 5173
```

Then open **http://localhost:3000**. Always use port 3000, not the Vite port (5173): Express serves the page and the API, so cookies and API calls only work there.

| Script | What it does |
|---|---|
| `npm run server-dev` | Starts Express with auto-restart on file changes |
| `npm run client-dev` | Starts the Vite dev server for React |
| `npm run migrate` | Applies any new SQL files in `server/migrations/` |

## Project files

### Root
| File | Contents |
|---|---|
| `PROPOSAL.md` | The approved project proposal. This file is never changed. |
| `README.md` | This file: project overview, setup, how to run, file guide. |
| `CLAUDE.md` | Instructions for Claude Code: course requirements, business rules, code conventions, workflow. |
| `package.json` | The project's single package file: dependencies for client and server, plus the npm scripts. |
| `.env.example` | Template for `.env`, which holds the database URL and ports. `.env` itself is never committed. |

### Docs (`docs/`)
| File | Contents |
|---|---|
| `features_to_add.md` | Feature ideas beyond the approved proposal. |
| `instructions.md` | The course's assignment text. Kept locally only; it is gitignored and not in the repo. |

### Server (`server/`)
| File | Contents |
|---|---|
| `server.js` | Creates the Express app, adds middleware, mounts the API routes, and serves the Handlebars page that loads React. |
| `db/connection.js` | PostgreSQL connection pool. |
| `migrate.js` | Migration runner. Applies each new `.sql` file in `migrations/` once, in order, and records it in a `schema_migrations` table. |
| `migrations/001_languages_users_sessions.sql` | `languages` (seeded with English and Spanish), `users` (role: customer, employee or admin; required phone, optional email, account type, language), and `sessions`. |
| `migrations/002_catalog.sql` | `size_codes` (seeded with the code → inch table), `categories`, `items`, and `item_variants`. |
| `migrations/003_cart_orders.sql` | `cart_items`, `orders` (status, pickup date, cancellation), and `order_items`. |
| `migrations/004_notifications.sql` | `notifications` for in-site notices. |
| `migrations/005_case_insensitive_username_email.sql` | Makes usernames unique ignoring case (`Logan` and `logan` can't both exist), lets accounts share an email, and indexes emails for case-insensitive lookup. || `controllers/auth.js` | `/api/auth` routes: register (always creates a personal customer account; phone required, email optional), login (refuses deactivated accounts), logout, and get current user with their role. |
| `models/users.js` | Database functions for users and sessions. Expired sessions and deactivated accounts are never treated as logged in. |
| `middleware/auth.js` | `loadUser` (attaches the logged-in user, including role, to each request) and `requireAuth` (returns 401 if not logged in). |
| `utils/phone.js` | `normalizePhone`: turns any typed US phone format into the 10 digits stored in the database. |
| `views/index.handlebars` | The only server-rendered page; it loads the React app. |

### Client (`client/`)
| File | Contents |
|---|---|
| `vite.config.js` | Vite configuration. |
| `src/main.jsx` | React entry point; wraps the app in the router and auth provider. |
| `src/App.jsx` | Root component; defines the client-side routes. |
| `src/index.css` | Global styles. |
| `src/contexts/AuthContext.jsx` | Holds the logged-in user for the whole app. |
| `src/hooks/useAuth.js` | Hook for reading the auth context. |
| `src/hooks/useRequireUser.js` | Hook for pages that need login; redirects to the login page if no one is logged in. |
| `src/components/Navbar.jsx` | Navigation bar shown on every page; highlights the link for the current page. |
| `src/pages/` | Page components: `Home.jsx`, `Login.jsx`, `Register.jsx`. |
| `src/assets/` | Images (`logo.png`). |
