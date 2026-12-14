# Logan's Plumbing Order Service

CS 2610 final project. Customers of Logan's Plumbing Supply build a parts order online and choose a pickup date, and employees use the site to get the order ready before the customer arrives. See [PROPOSAL.md](PROPOSAL.md) for the full project plan.

**Stack:** React (Vite, React Router) single-page app → Express JSON API → PostgreSQL. Express renders only the first page (`server/views/index.handlebars`), which loads the React app; React renders everything else.

> **Status:** The database schema is in place (see `server/migrations/`). Login, logout and registration work: registering creates a `customer` account with a `personal` account type, which only an admin can change to `business` or `city`. The read-only catalog API is in place (`GET /api/categories`, `GET /api/categories/:id/items`, `GET /api/items/:id`); there are no catalog pages in React yet. Cart API (any logged-in user): `GET /api/cart`, `POST /api/cart`, `PATCH /api/cart/:id`, `DELETE /api/cart/:id`, `DELETE /api/cart`. A cart line holds 1–9,999 of a variant; cut pipe needs a length in whole feet. Orders API (any logged-in user): `GET /api/orders/pickup-window`, `POST /api/orders`, `GET /api/orders` and `GET /api/orders/:id` (customers see their own; employees and admins see all), `PATCH /api/orders/:id/status` (staff only), `POST /api/orders/:id/cancel`. There are no cart or order pages in React yet. This README will be updated as features are built.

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

### Test data (optional)

The migrations create empty catalog tables. To fill them with a sample catalog, run this after `npm run migrate` (uses the `DATABASE_URL` from your `.env`):

```bash
psql "postgres://your_user:your_password@localhost:5432/your_db" -f server/test-data/catalog.sql
```

It's safe to run more than once: rows that already exist are skipped.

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
| `db/connection.js` | PostgreSQL connection pool. `DATE` columns come back as plain `"YYYY-MM-DD"` strings so they never shift by a day. |
| `migrate.js` | Migration runner. Applies each new `.sql` file in `migrations/` once, in order, and records it in a `schema_migrations` table. |
| `migrations/001_languages_users_sessions.sql` | `languages` (seeded with English and Spanish), `users` (role: customer, employee or admin; required phone, optional email, account type, language), and `sessions`. |
| `migrations/002_catalog.sql` | `size_codes` (seeded with the code → inch table), `categories`, `items`, and `item_variants`. |
| `migrations/003_cart_orders.sql` | `cart_items`, `orders` (status, pickup date, cancellation), and `order_items`. |
| `migrations/004_notifications.sql` | `notifications` for in-site notices. |
| `migrations/005_case_insensitive_username_email.sql` | Makes usernames unique ignoring case (`Logan` and `logan` can't both exist), lets accounts share an email, and indexes emails for case-insensitive lookup. |
| `controllers/auth.js` | `/api/auth` routes: register (always creates a personal customer account; phone required, email optional), login (refuses deactivated accounts), logout, and get current user with their role. |
| `controllers/categories.js` | `/api/categories` routes (public): list categories, and list the orderable items in one category. |
| `controllers/items.js` | `/api/items` route (public): one item with its active variants. |
| `controllers/cart.js` | `/api/cart` routes for the logged-in user's own cart (any role; guests get 401): view the cart; add a variant (adding the same variant at the same length again raises the quantity, at most 9,999; cut-to-length pipe requires a whole-feet length, other items refuse one); change a line's quantity or remove a line (only your own lines; others' get 404); empty the cart. |
| `controllers/orders.js` | `/api/orders` routes (any logged-in user; guests get 401): the earliest and latest pickup dates for an order placed now; place an order from the cart (pickup date checked on the server; notes optional, at most 500 characters; refused if the cart is empty or has unavailable lines); list orders (customers: their own, newest first; staff: all, soonest pickup first, with the customer's username, phone and language; optional `?status=` filter); view one order with its lines (customers: only their own, others' get 404; staff also see the customer's contact details and who cancelled it); change an order's status (staff only; one step forward or back along submitted → in_progress → ready → picked_up; picked-up and cancelled orders can't change); cancel an order (customers: their own, while submitted or in progress; staff: any order not yet picked up; records when and by whom). |
| `models/orders.js` | Order queries. `createOrderFromCart` creates the order, copies the cart into `order_items` and empties the cart in one transaction. `listOrdersForUser` and `listAllOrders` (the staff queue); `findOrderById` and `listOrderItems` for one order; `updateOrderStatus` and `cancelOrder` (each only changes the order if its status hasn't changed since it was read). |
| `models/users.js` | Database functions for users and sessions. Expired sessions and deactivated accounts are never treated as logged in. |
| `models/catalog.js` | Read-only catalog queries. Only active items and variants are returned; items with no active variants are left out. |
| `models/cart.js` | Cart queries, always limited to one user's rows. Lines whose variant or item was hidden are kept and marked `available: false`. |
| `middleware/auth.js` | `loadUser` (attaches the logged-in user, including role, to each request) and `requireAuth` (returns 401 if not logged in). `isStaff` (true for employees and admins) and `requireStaff` (401 if not logged in, 403 if not staff). |
| `middleware/notFound.js` | `apiNotFound`: answers any `/api` URL that no route handled with a JSON 404 instead of the React page. |
| `utils/phone.js` | `normalizePhone`: turns any typed US phone format into the 10 digits stored in the database. |
| `utils/ids.js` | `parseId`: checks that a route's `:id` is a positive whole number, so bad ids get a 400 instead of a database error. |
| `utils/numbers.js` | `parseWholeNumber`: checks that a request-body value (like a quantity or length) is a positive whole number. |
| `utils/pickupDates.js` | The pickup-date rules (no Sundays; same day before noon, else the next pickup day; Sunday orders start Tuesday; at most 14 days out), in the server's local time: `earliestPickupDate`, `latestPickupDate`, `checkPickupDate`. |
| `test-data/catalog.sql` | Optional test catalog (categories, items, variants). See "Test data" above. |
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
