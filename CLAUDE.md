# CLAUDE.md

Guidance for Claude Code when working in this repo.

## Overview

**Logan's Plumbing Order Service** is a solo CS 2610 final project. Customers of Logan's Plumbing Supply (an irrigation and plumbing store) build a parts order online and pick a pickup date, and employees use the site to have the order ready when the customer arrives. There are no prices and no online payment: customers pay in the store.

`PROPOSAL.md` uses the earlier names "Durk's Online Ordering" and "Durk's Plumbing Supply". Use the Logan's names everywhere else.

**Stack:** React single-page app (Vite, React Router v7) → Express API that returns JSON → PostgreSQL (`pg`). Express renders only the first page (`server/views/index.handlebars`), which loads React. React renders everything else.

## Commands

```bash
npm install
npm run migrate      # apply new .sql files in server/migrations/
npm run server-dev   # Express on :3000, auto-restarts
npm run client-dev   # Vite on :5173
npm run load-test-data       # optional test data: runs server/test-data/catalog.sql (one transaction)
npm run create-first-admin   # optional test data: admin from ADMIN_USERNAME/ADMIN_PASSWORD in .env
```

Open the app at **http://localhost:3000**, never at :5173. Cookies and `/api` calls only work on the Express port.

**Tooling:** node and npm are installed in WSL through nvm, not on Windows. Run them with `wsl -d Ubuntu -- bash -ic "cd ~/cs2610/final-project && <cmd>"`. `gh` is installed on Windows, not in WSL. Run `git` through WSL too (Windows git refuses the `\\wsl.localhost` path as "dubious ownership").
- `node --watch` (`npm run server-dev`) doesn't see edits made from Windows through `\\wsl.localhost`. The user's own server on :3000 keeps running old code until they restart it, so tell them to restart it, and never stop it yourself.
- **Testing the API:** the database user can't create databases, and the user's real tables must not be changed without asking (test data is loaded only when they say so). Test in a throwaway schema instead: create a schema (e.g. `claude_test`), run every migration and `server/test-data/catalog.sql` into it with `SET search_path`, start a temporary server on another port (e.g. 3005) with `DATABASE_URL` plus `?options=-c%20search_path%3Dclaude_test`, call it with curl, then stop the server and `DROP SCHEMA ... CASCADE`.
- Run `psql` with `-X`: the user's `.psqlrc` prints "Pager usage is off", which breaks scripted output.

## Project structure

```
docs/                  project notes: instructions.md (assignment text, gitignored), features_to_add.md (ideas beyond the proposal)
server/
  server.js            Express app, middleware, API route mounting, serves the SPA shell
  db/connection.js     pg pool
  migrate.js           migration runner (records applied files in schema_migrations)
  load-catalog.js      optional: runs test-data/catalog.sql in one transaction (`npm run load-test-data`)
  migrations/          numbered .sql files: 001_..., 002_... (never edit one that's already applied; add a new one)
  controllers/         Express routers, one per resource, mounted under /api/... (a user's own orders: /api/orders; staff work on all orders: /api/staff/orders; admin-only: /api/admin/..., including the catalog editor at /api/admin/catalog/categories, /items, /variants and /lengths; the Expert Advice board: /api/discussion, /api/discussion/answers, /api/admin/discussion/reports)
  models/              all SQL lives here; controllers call model functions
  notifications/       notify.js (who is told what, called by the order and board controllers after a change saves; never throws) and sms.js (sendSms: console provider, swappable for a real one)
  jobs/                work the server runs on a timer: cancelledOrderCleanup.js (deletes orders cancelled 2+ days ago, at startup and hourly)
  middleware/          all custom middleware (auth.js: loadUser, requireAuth, isStaff, requireStaff, requireAdmin; notFound.js: apiNotFound; errors.js: apiErrorHandler)
  utils/               small helpers with no SQL: phone.js, passwords.js (72-byte limit), accountFields.js (email/phone/language checks), ids.js (parseId), numbers.js (parseWholeNumber), pickupDates.js (pickup-date rules), orderRules.js (cancel rules), itemImages.js (uploaded item pictures: type check, save, delete)
  test-data/           optional test data run by hand, not migrations: catalog.sql (loaded by server/load-catalog.js, `npm run load-test-data`), create-admin.js (`npm run create-first-admin`; first admin from ADMIN_USERNAME/ADMIN_PASSWORD in .env)
  views/index.handlebars  the only server-rendered page
client/public/images/items/  item pictures, named by items.image_file
client/src/
  main.jsx, App.jsx    entry point and client-side routes
  pages/               one component per route
  components/          shared UI (AdminOnly / StaffOnly wrap admin and staff pages; ConfirmDialog is the one <dialog> confirmation for deactivate/delete; LanguageSelect is the one language menu; Navbar's NavMenu is the drop-down used by the "Admin" and name menus)
  contexts/, hooks/    auth, cart-count and unread-notification-count contexts, useAuth, useCart, useNotifications, useRequireUser, useApiData (load a GET route)
  utils/api.js         api(path, { method, body, file }): every fetch goes through it (file: a raw upload, e.g. an item picture); throws Error with the server's { error } message
  utils/storeInfo.js   the store's details and Contact page text (placeholders), shared by Home, Contact and order pages
  index.css            all styles, plain CSS (no framework); phone rules under @media (max-width: 720px), except the navbar's at 820px
```

The README has a guide to every file. Keep it current (see Workflow).

## Course requirements (from docs/instructions.md)

- **SPA only.** Use client-side routing with no full-page reloads. The server must not render pages beyond the initial HTML shell.
- **The API returns JSON** and is backed by PostgreSQL. The database must stay central to the app, not a trivial add-on.
- **Submission is a zip** that must run with exactly `npm install`, `npm run migrate`, `npm run client-dev` and `npm run server-dev`. Don't add setup steps beyond these, apart from the optional test data explained in the README (`npm run load-test-data` and `npm run create-first-admin`).
- **`PROPOSAL.md` is the approved proposal. Never edit it.** It defines the scope: build the core features first, then the stretch features.
- **`README.md` started from the proposal** and must be kept up to date as the project changes.
- **The user must be able to explain all submitted code.** Prefer clear, conventional code over clever code, and explain anything non-obvious when asked.

## Business rules

These rules come from the original project's design doc and apply unchanged.

**Roles:** customer, employee, admin. A visitor who isn't logged in is a "guest" (browse catalog and Contact page only), but guest is not a stored role.
- **Self-registration (`/register`) always creates a `customer` with account type `personal`.** The server sets both; they never come from the request body. **Only an admin can change an account type** to `business` or `city` (after the store verifies them outside the site), and only admins can create employee or admin accounts or change a role. No customer-facing route (e.g. profile editing) may change `role` or `account_type`.
- Usernames are unique ignoring case (`Logan` and `logan` can't both exist) and are matched ignoring case at login; the typed capitalization is kept for display. Passwords are case-sensitive, accept any characters, are never trimmed, and are limited to 72 bytes (bcrypt's limit).
- Every account needs a US 10-digit phone number. Email is optional, compared ignoring case, and may be shared by several accounts. Customers also have an account type (personal / business / city; stored only, for now) and an optional language (English, Spanish, or "No preference", managed by admins).
- **Languages** (stretch, built: `/admin/languages`, `/api/admin/languages`): admins add, rename, reorder (Move up / Move down) and hide or show languages; they're never deleted. Names are 1–50 characters and unique ignoring case. A hidden language isn't offered any more, but accounts that chose it keep it: the server's `checkLanguage` accepts the account's current language, and `LanguageSelect` shows it as "(no longer offered)".
- **Catalog editor** (stretch, built: API at `/api/admin/catalog/...`; pages `/admin/catalog` categories, `/admin/catalog/:categoryId` items, `/admin/catalog/items/:itemId` one item with its details, picture, sizes and lengths): admins add, rename, reorder and hide categories, items and sizes; nothing in the catalog is ever deleted. A hidden category hides everything in it from customers, and cart lines for hidden things are unavailable. Names are unique ignoring case (items within a category, size labels within an item). Size labels fill in from the picked size codes and stay editable. Pipe items have a list of stock lengths (`item_lengths`, e.g. "100 ft roll", "300 ft roll"; edited like sizes, never deleted) that every size comes in, and the item may also be cut to length (`items.allows_custom_length`). The item page shows a Size menu, then a Length menu (the stock lengths, plus "Custom length", which shows a feet box). Hiding a length or turning off cutting makes cart lines that use it unavailable. Item pictures are optional: uploaded as the raw request body (`express.raw()`, no npm package), JPEG / PNG / WebP up to 5 MB checked by the file's first bytes, saved in `client/public/images/items/` as `item-<id>-<time>.<ext>`.
- **Admin pages live in the navbar's "Admin" menu** (Accounts, Languages, Catalog), not as separate navbar links: the navbar is full.
- Customers edit their own email, phone and language (`/api/profile`); employees' and admins' details are edited by an admin. Any logged-in user can change their own password: it requires the current password and logs the account out on every device, including the current one. Admins reset forgotten passwords; there is no "forgot password" flow.
- Admins can deactivate an account (it can't log in and its data stays) or delete one (this removes all of its orders). **Both actions require a second confirmation**, enforced on the server too: the request must include `{ confirm: true }`. In React, clicking Deactivate or Delete opens one in-page confirmation dialog (HTML `<dialog>`), and only confirming in it sends the request.
- **Admins can't deactivate, delete, or change the role of their own account.** This also guarantees there is always at least one admin.
- **Usernames never change** after an account is created.
- Admin password resets: the admin types the new password, and the account is logged out on every device. Deactivating also logs the account out everywhere.
- Employees and admins have no account type (`account_type` is NULL). Changing an account to a staff role clears it; changing one to customer requires choosing an account type.

**Orders:**
- The cart is saved in the database (`cart_items`). An order copies the cart into `order_items` (variant, quantity, and custom length for cut pipe).
- **Any logged-in user (customer, employee or admin) has a cart and can place orders.** Guests have neither.
- A cart line holds a quantity of 1–9,999. A pipe line has exactly one of a stock length (`length_id`) or a custom length in **whole feet** (no decimals, only if the item can be cut); items without lengths have neither.
- If an admin hides an item or variant that's already in a cart, the line stays in the cart marked unavailable, and the order is refused until it's removed.
- Customers can't edit an order after submitting it. Orders can have free-text notes, at most 500 characters.
- Statuses: `Submitted → In Progress → Ready → Picked Up`, plus `Cancelled`. Staff move an order **one step forward or one step back** (back is for undoing a mistake). Nothing moves out of `Picked Up` or `Cancelled`. Customers can cancel only while an order is `Submitted` or `In Progress`. Staff can cancel at any status except `Picked Up`.
- Cancelled orders stay visible and are deleted automatically 2 days after cancellation (stretch, built: `server/jobs/cancelledOrderCleanup.js` runs at startup and hourly; orders carry `deletes_at`, shown on the order page and cards).
- Customers see only their own orders. Employees and admins see all orders, including the customer's phone and language.

**Pickup dates** (date only, server's local time zone; **always validated on the server**, even though the client also limits the date input):
- Sunday is never a pickup day.
- Orders placed Monday–Saturday before noon can be picked up the same day. At or after noon, the next pickup day (Saturday afternoon rolls to Monday).
- Orders placed on Sunday can be picked up Tuesday at the earliest.
- The pickup date can be at most 14 days after the day the order is placed.

**Size codes** are always shown as inches. They apply to fittings, all pipe (including drainpipe) and Teflon tape, but not to glue, clamps or timers, which are shown as written.

| Code | .25 | .5 | .75 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Size | ⅛" | ¼" | ⅜" | ½" | ¾" | 1" | 1¼" | 1½" | 2" | 2½" | 3" | 4" | 5" (unused) | 6" |

**Expert Advice board** (beyond the proposal; `docs/features_to_add.md`; pages `/discussion`, `/discussion/new`, `/discussion/:id`, admin `/admin/reports`):
- Anyone, guests included, can read questions and answers. Asking, answering, upvoting and reporting need a login.
- Badges come from the author's account: employees and admins get "Store staff"; customers with account type `business` or `city` get "Verified expert". There's no separate expert flag.
- Answers can be upvoted (once per person, not your own). Questions and answers can be reported (once per person, not your own, with an optional reason).
- Authors can delete their own questions and answers but never edit them. Deleting a question deletes its answers.
- Admins remove posts (reported or not): a removed post is hidden everywhere on the board but kept in the database, and can be restored. Admins can also dismiss reports and keep the post. A removed question hides its answers.

**Notifications (stretch, built: `/api/notifications`, page `/notifications`):** a customer gets SMS plus an in-site notification when they submit an order, on every status change, and on any cancellation. Staff (active employees and admins) get an in-site notification for each new order, except the one who placed it. The asker of an Expert Advice question gets an in-site notification (no SMS) when someone else answers it. SMS is printed to the server console, behind an interface (`server/notifications/sms.js`) so a real provider (e.g. Twilio) can be added later.
- A notice links to at most one order or question and is deleted with it. Clicking one marks it read and opens it; "Mark all as read" clears the rest. The unread count sits on the navbar's name menu and is checked on every page change and once a minute.

## Code conventions

- Use parameterized SQL only (`$1, $2`), never string concatenation. Keep SQL in `server/models/`.
- **Put every custom Express middleware in `server/middleware/`**, never inline in `server.js` or a controller. `server.js` and controllers import and mount it. (Package middleware like `express.json()` is just configured in `server.js`. The dev-only Vite redirect in `server.js` is the one exception, since it's part of the dev/production setup.)
- **Enforce permissions on the server** in every route (role and ownership checks). Hiding a button in React doesn't count.
- Errors come back as `{ error: "message" }` with the right status code (400 / 401 / 403 / 404 / 500).
- Sessions use random IDs, expire, and live in HTTP-only cookies. Store passwords only as bcrypt hashes.
- Use React function components and hooks, and load data from relative `/api/...` URLs through `client/src/utils/api.js` (or the `useApiData` hook for GETs).
- To return somewhere after login, pass it as navigation state: `<Link to="/login" state={{ from: path }}>`. Login and Register only call `setUser`; their "already logged in" `<Navigate>` sends the user to `from`. Don't also call `navigate()` there: React Router v7 runs it as a low-priority transition, so the `<Navigate>` check renders first and wins.
- Build the front end one page at a time, and pause for the user's review after each page.
- **The site must work well on a phone**, for customers on job sites and employees in the warehouse.
- Don't add npm dependencies without asking.

## Workflow

- **Ask before assuming.** When something is unclear, give the options with a recommendation, and let the user decide.
- **Update `README.md` as part of every change** that adds, removes or renames files, or changes setup, scripts or features.
- **Suggest a commit** (with a drafted message) after each working feature, before a big or risky change, and after each bug fix. Commit only when the user approves, and never push unless told to.
- **Commit size:** one commit per API route. A supporting change, fix or new helper that's a separate thing gets its own commit too; use judgment about what belongs together. When the user asks for work to be committed this way (as they did for the cart and orders APIs), that request approves those commits.
- The user reviews every change and tests by hand in the browser for each role, so say what to click to check a change.
- `docs/instructions.md` (the assignment text) is gitignored and must stay out of the public repo. `docs/features_to_add.md` holds ideas beyond the proposal. Don't build them unless asked.
