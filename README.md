# Logan's Plumbing Order Service

CS 2610 final project. Customers of Logan's Plumbing Supply build a parts order online and choose a pickup date, and employees use the site to get the order ready before the customer arrives. See [PROPOSAL.md](PROPOSAL.md) for the full project plan.

**Stack:** React (Vite, React Router) single-page app → Express JSON API → PostgreSQL. Express renders only the first page (`server/views/index.handlebars`), which loads the React app; React renders everything else.

## Status

Progress against the core features in the proposal. This list is updated as features are built.

| Feature | Server API | React pages |
|---|---|---|
| Database schema (`server/migrations/`) | Done | — |
| Login, logout, registration (registering creates a `personal` customer account) | Done | Done |
| Catalog browsing (with adding to the cart) | Done | Done |
| Cart saved in the database | Done | Done |
| Orders: submit with pickup-date rules, view, cancel | Done | Submit (checkout on the Cart page), order detail and cancel, and the My Orders list are done |
| Staff order queue: filter, sort, change status | Done | Done (status changes on the order page) |
| Admin account management | Done | Done |
| Contact page | — | Done (placeholder details) |

Stretch features:

| Feature | Server API | React pages |
|---|---|---|
| Profile editing and password change | Done | Done |
| Automatic deletion of cancelled orders 2 days after cancelling | Done | Done (the order page and cards say when) |
| Admin management of the language list (add, rename, reorder, hide) | Done | Done (Admin menu → Languages) |
| Notifications: in-site notices for order updates and new answers, plus SMS printed to the server console | Done | Done (the count on your name in the navbar, and the Notifications page) |
| Catalog editor: categories, items, sizes, pipe lengths and pictures (hide, never delete) | Done | Done (Admin menu → Catalog) |
| Custom cut lengths for pipe (plus stock lengths like "100 ft roll") | Done | Done (the item page's Length menu) |

Beyond the proposal:

| Feature | Server API | React pages |
|---|---|---|
| Expert Advice board: questions, answers, upvotes, reports, admin removal | Done | Done |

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
   ADMIN_USERNAME=Admin
   ADMIN_PASSWORD=1
   ```
   `ADMIN_USERNAME` and `ADMIN_PASSWORD` are the admin account `npm run migrate` creates (see "Test data" below).
4. Create the tables and the test data:
   ```bash
   npm run migrate
   ```
   It applies every new file in `server/migrations/`, then loads the sample catalog and creates the admin account. Log in at http://localhost:3000 with `ADMIN_USERNAME` / `ADMIN_PASSWORD`.

### Test data

`npm run migrate` sets up the test data after the migrations, so a new database is ready to use:

- **Sample catalog:** 6 categories, 18 items, their sizes, stock lengths for the 4 pipe items, and pictures of the 9 fittings, from `server/test-data/catalog.sql`. It's loaded only while the catalog is empty (no categories), so later runs never touch a catalog an admin has started editing. It runs in one transaction: if anything fails, nothing is saved. (To load it into a database that already has categories, run `psql "<your DATABASE_URL>" -f server/test-data/catalog.sql`; rows that already exist are skipped, and a fitting that already has a picture keeps it.)
- **Admin account:** see below.

The output says what was done or skipped, for example `Test catalog: skipped, the catalog already has categories.`

**Item pictures.** Pictures are optional; an item without one shows a "No picture yet" box. The test catalog gives the 9 fittings a picture each: drawings (SVG files such as `pvc-90-elbow.svg`) in `client/public/images/items/`, made for this project. An admin can upload one in the catalog editor (JPEG, PNG or WebP, at most 5 MB; square looks best), and it's saved in `client/public/images/items/` as `item-<id>-<time>.<ext>`. You can also put a file in that folder yourself and set the item's `image_file` to its name:

```sql
UPDATE items SET image_file = 'pvc-pipe.jpg' WHERE name = 'PVC Pipe';
```

**Admin account.** A new database has no admin, and only an admin can create employee and admin accounts, so `npm run migrate` creates the first one. It reads `ADMIN_USERNAME` and `ADMIN_PASSWORD` from `.env` (`Admin` / `1` in `.env.example`) and creates that account as an admin with a placeholder phone number, which can be changed after logging in. If an account with that username already exists, it changes nothing; if the two settings are missing, it skips the admin and says so. These are test credentials: use a real password on any database other than your own.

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
| `npm run migrate` | Applies any new SQL files in `server/migrations/`, then loads the sample catalog (if the catalog is empty) and creates the admin account from `.env` (see "Test data") |

> **Editing from Windows (WSL):** if the project lives in WSL and you edit files from Windows (for example VS Code opened through `\\wsl.localhost`), `npm run server-dev` may not notice the changes. Stop it (Ctrl+C) and start it again to load them.

## API reference

Every route returns JSON. Errors always look like `{ "error": "message" }`, with status 400 (bad input, including a body that isn't valid JSON), 401 (not logged in), 403 (wrong role), 404 (not found, or belongs to someone else), 409 (changed by someone else first), 413 (body over 100 KB) or 500 (server error). Login uses an HTTP-only `session_id` cookie, so the browser sends it automatically. A login lasts 24 hours.

"Staff" means employees and admins. Ids in URLs must be positive whole numbers.

### Auth (`/api/auth`)
| Method and route | Who | Body | Returns |
|---|---|---|---|
| `POST /api/auth/register` | Anyone | `{ username, password, phone, email? }` | `{ user }` and logs in. Always a `customer` with a `personal` account type. |
| `POST /api/auth/login` | Anyone | `{ username, password }` | `{ user }`. Deactivated accounts get 403. |
| `POST /api/auth/logout` | Anyone | — | `{ message }` |
| `GET /api/auth/me` | Anyone | — | `{ user }`, or `{ user: null }` if not logged in |

### Catalog (`/api/categories`, `/api/items`)
| Method and route | Who | Body | Returns |
|---|---|---|---|
| `GET /api/categories` | Anyone | — | `{ categories: [{ id, name }] }` |
| `GET /api/categories/:id/items` | Anyone | — | `{ category, items: [{ id, name }] }`, only items with something to order |
| `GET /api/items/:id` | Anyone | — | `{ item: { id, name, image_file, category_id, category_name, allows_custom_length, variants: [{ id, label }], lengths: [{ id, label }] } }`. For pipe, `lengths` are the stock lengths every size comes in (`"100 ft roll"`), and `allows_custom_length` means the store also cuts it to a length in feet; other items have no lengths. `image_file` is a file name in `client/public/images/items/`, or `null` (see "Item pictures") |

Only shown categories, items and sizes appear here. A hidden category hides everything in it: its page and its items' pages are 404s, and cart lines for them are marked unavailable.

### Admin catalog (`/api/admin/catalog/...`)
Admins edit the catalog: categories, the items in them, each item's sizes (`item_variants`, what customers pick and order) and, for pipe, its stock lengths (`item_lengths`). Nothing is deleted, since old orders point to items, sizes and lengths; each has `active`, and hiding one (`active: false`) takes it out of the catalog. Names are unique ignoring case (categories everywhere, items within their category, size labels within their item); categories are 1–50 characters, items and size labels 1–100. Everything here is admin only: guests get 401, other roles 403. Renaming an item, size or length also changes how old orders show it.

Lists come in display order, and new things go at the end of their list. Each **Move** route takes `{ direction: "up" | "down" }`, moves one place (already at that end → 400), and returns the whole list in its new order.

| Route | Body | Does |
|---|---|---|
| `GET /api/admin/catalog/categories` | — | `{ categories }`, hidden ones included: `id, name, active, sort_order, item_count`. |
| `POST /api/admin/catalog/categories` | `{ name }` | Adds a category. Returns 201 `{ category }`. |
| `GET /api/admin/catalog/categories/:id` | — | `{ category, items }`: every item in it, hidden ones included: `id, name, active, sort_order, image_file, category_id, category_name, category_active, variant_count, active_variant_count`. |
| `PATCH /api/admin/catalog/categories/:id` | any of `{ name, active }` | Renames it and/or hides or shows it. Returns `{ category }`. |
| `POST /api/admin/catalog/categories/:id/move` | `{ direction }` | Returns `{ categories }`. |
| `POST /api/admin/catalog/items` | `{ category_id, name }` | Adds an item. It has no sizes yet, so customers don't see it until one is added. Returns 201 `{ item }`. |
| `GET /api/admin/catalog/items/:id` | — | `{ item, size_codes }`: the item (with `allows_custom_length`), all its `variants` (hidden ones included: `id, item_id, label, size_code_1, size_code_2, active, sort_order`) and `lengths` (hidden ones included: `id, item_id, label, active, sort_order`), and every size code (`{ code, display }`, e.g. `{ code: 3, display: "1\"" }`) for the Size menus. |
| `PATCH /api/admin/catalog/items/:id` | any of `{ name, category_id, active, allows_custom_length }` | Renames it, moves it to another category (at the end of that list), hides or shows it, and/or sets whether it can be cut to length (turning that off makes cut cart lines unavailable). Its name must be free in the category it ends up in. Returns `{ item }`. |
| `POST /api/admin/catalog/items/:id/move` | `{ direction }` | Moves it within its category. Returns `{ items }`. |
| `PUT /api/admin/catalog/items/:id/image` | the picture file itself | Uploads the item's picture. The body isn't JSON: it's the file, sent with `Content-Type: image/jpeg`, `image/png` or `image/webp`, at most 5 MB (larger → 413). The server checks the file's first bytes to make sure it really is one of those types (anything else → 400), saves it in `client/public/images/items/` as `item-<id>-<time>.<ext>`, and deletes the item's previous uploaded picture. Returns `{ item }`. |
| `DELETE /api/admin/catalog/items/:id/image` | — | Removes the picture (no picture → 400) and deletes the file if it was uploaded; a picture someone put in the folder by hand is left there. Returns `{ item }`. |
| `POST /api/admin/catalog/variants` | `{ item_id, label, size_code_1?, size_code_2? }` | Adds a size. `label` is what customers see; the page fills it in from the size codes (`1" x ½"`). Size codes are `null` or one of the store's codes, and Size 2 needs Size 1. Returns 201 `{ variant }`. |
| `PATCH /api/admin/catalog/variants/:id` | any of `{ label, size_code_1, size_code_2, active }` | Changes the size and/or hides or shows it. A new label also shows on old orders. Returns `{ variant }`. |
| `POST /api/admin/catalog/variants/:id/move` | `{ direction }` | Moves it within its item. Returns `{ variants }`. |
| `POST /api/admin/catalog/lengths` | `{ item_id, label }` | Adds a stock length to an item (pipe: `"300 ft roll"`), at the end of its list. Labels are 1–50 characters and unique within the item, ignoring case. Every size of the item comes in each length. Returns 201 `{ length }`. |
| `PATCH /api/admin/catalog/lengths/:id` | any of `{ label, active }` | Renames the length and/or hides or shows it. A new label also shows on old orders; hiding one makes cart lines at that length unavailable. Returns `{ length }`. |
| `POST /api/admin/catalog/lengths/:id/move` | `{ direction }` | Moves it within its item. Returns `{ lengths }`. |

### Profile (`/api/profile`)
The logged-in user's own account. These routes always act on the account in the session cookie, never on an id from the request.

| Method and route | Who | Body | Does |
|---|---|---|---|
| `GET /api/profile` | Logged in | — | `{ profile: { id, username, email, phone, role, account_type, language_id, language, created_at } }` |
| `PATCH /api/profile` | Customers | any of `{ email, phone, language_id }` | Edits your own contact details and language; fields not sent stay as they are. `""` or `null` clears email; `null` language means "No preference". Sending `role` or `account_type` is refused (403), as are `username` and `password` (400). Employees and admins get 403: an admin edits staff accounts. Returns `{ profile }`. |
| `POST /api/profile/password` | Logged in | `{ current_password, new_password }` | Changes your own password after checking the current one (wrong → 400). The new password isn't trimmed and is at most 72 bytes. Afterwards the account is logged out on every device, this one included, and must log in again. |

### Languages (`/api/languages`)
| Method and route | Who | Body | Returns |
|---|---|---|---|
| `GET /api/languages` | Anyone | — | `{ languages: [{ id, name }] }`, active languages only, in the order admins set. "No preference" is no language (`language_id: null`). |

Accounts choose only an active language, but an account keeps a language an admin hides later: `PATCH /api/profile` and `PATCH /api/admin/users/:id` accept the account's current language even if it's hidden.

### Admin languages (`/api/admin/languages`)
Admins manage the language list. Languages are hidden, never deleted, so accounts that chose one keep it. Names are 1–50 characters and unique ignoring case. Each language is `{ id, name, active, sort_order, account_count }` (`account_count`: how many accounts chose it).

| Method and route | Who | Body | Does |
|---|---|---|---|
| `GET /api/admin/languages` | Admin | — | `{ languages }`: all of them, hidden ones included, in menu order. |
| `POST /api/admin/languages` | Admin | `{ name }` | Adds a language at the bottom of the menus. Returns 201 `{ language }`. A name another language has (ignoring case) → 400. |
| `PATCH /api/admin/languages/:id` | Admin | any of `{ name, active }` | Renames it and/or hides it (`active: false`) or shows it again (`active: true`). Returns `{ language }`. |
| `POST /api/admin/languages/:id/move` | Admin | `{ direction: "up" \| "down" }` | Moves it one place in the menus. Already at that end → 400. Returns the whole list, `{ languages }`, in its new order. |

### Cart (`/api/cart`)
Each logged-in user (any role) has their own cart. Every route returns the whole cart: `{ items: [{ id, variant_id, item_id, item_name, variant_label, length_id, length_label, quantity, custom_length, available }] }`. A pipe line has a stock length (`length_id` and `length_label`, e.g. "100 ft roll") or a `custom_length` (cut to that many feet); other lines have neither. `available` is `false` when something was hidden or changed since it was added (see `models/cart.js`). Lines that belong to someone else get 404.

| Method and route | Who | Body | Does |
|---|---|---|---|
| `GET /api/cart` | Logged in | — | Shows the cart |
| `POST /api/cart` | Logged in | `{ variant_id, quantity, length_id?, custom_length? }` | Adds a variant. The same variant at the same length raises that line's quantity. Quantity 1–9,999. Pipe needs exactly one of `length_id` (one of the item's shown lengths) or `custom_length` (whole feet, if the item can be cut to length); other items take neither. |
| `PATCH /api/cart/:id` | Logged in | `{ quantity }` | Changes a line's quantity (1–9,999) |
| `DELETE /api/cart/:id` | Logged in | — | Removes one line |
| `DELETE /api/cart` | Logged in | — | Empties the cart |

### Orders (`/api/orders`)
The logged-in user's **own** orders. Every role (customer, employee, admin) uses these routes the same way; staff work on everyone's orders through `/api/staff/orders` below. Statuses are `submitted`, `in_progress`, `ready`, `picked_up` and `cancelled`. Dates are `"YYYY-MM-DD"` in the server's local time. Every order includes `deletes_at`: for a cancelled order, when it will be deleted for good (2 days after `cancelled_at`; see `server/jobs/cancelledOrderCleanup.js`), and `null` for any other order. The staff routes include it too. Placing, cancelling and (on the staff routes) changing the status of an order notify the customer and staff: see "Notifications" below.

| Method and route | Who | Body | Does |
|---|---|---|---|
| `GET /api/orders/pickup-window` | Logged in | — | `{ earliest, latest }`: the allowed pickup dates for an order placed now |
| `POST /api/orders` | Logged in | `{ pickup_date, notes? }` | Places an order from the whole cart and empties it. Returns 201 `{ order }`. The pickup date is checked against the store's rules; notes are at most 500 characters. Refused if the cart is empty or has unavailable lines. |
| `GET /api/orders?status=` | Logged in | — | `{ orders }`: the user's own orders, newest first. `status` is optional. |
| `GET /api/orders/:id` | Owner | — | `{ order }` with its `items`. Anyone else's order is a 404, the same as a missing one. |
| `POST /api/orders/:id/cancel` | Owner | — | Cancels the order, only while `submitted` or `in_progress` (once it's `ready`, the customer calls the store). Records when and by whom. |

### Staff orders (`/api/staff/orders`)
Employees and admins only: customers get 403, guests 401.

| Method and route | Who | Body | Does |
|---|---|---|---|
| `GET /api/staff/orders?status=` | Staff | — | `{ orders }`: every order, soonest pickup first, with `customer_username`, `customer_phone` and `customer_language`. `status` is optional: one status, or several separated by commas (`?status=submitted,in_progress,ready`). An unknown status gets 400. |
| `GET /api/staff/orders/:id` | Staff | — | `{ order }` with its `items`, the customer's contact details and `cancelled_by_username`. |
| `PATCH /api/staff/orders/:id/status` | Staff | `{ status }` | Moves the order one step forward or back along `submitted → in_progress → ready → picked_up`. Picked-up and cancelled orders can't change. 409 if someone else changed it first. |
| `POST /api/staff/orders/:id/cancel` | Staff | — | Cancels any order that isn't `picked_up`, including `ready` ones. Records when and by whom. |

### Admin accounts (`/api/admin/users`)
Admins only: employees and customers get 403, guests 401. User objects are `{ id, username, email, phone, role, account_type, language_id, language, active, created_at, order_count }` and never include the password hash.

| Method and route | Who | Body | Does |
|---|---|---|---|
| `GET /api/admin/users?role=&active=&q=` | Admin | — | `{ users }`, sorted by username. Optional filters: `role`, `active` (`true`/`false`), and `q`, which searches username, email and phone digits. |
| `GET /api/admin/users/:id` | Admin | — | `{ user }` |
| `POST /api/admin/users` | Admin | `{ username, password, phone, role, email?, account_type?, language_id? }` | Creates an account with any role. Returns 201 `{ user }`. Same username, password and phone rules as registration. Customers need an `account_type`; employees and admins can't have one. `language_id` must be an active language or `null`. |
| `PATCH /api/admin/users/:id` | Admin | Any of `{ email, phone, role, account_type, language_id }` | Changes only the fields sent; returns `{ user }`. Usernames never change; passwords and active status have their own routes. Admins can't change their own role. Changing to employee or admin clears the account type; changing to customer needs one. |
| `POST /api/admin/users/:id/password` | Admin | `{ password }` | Sets a new password the admin chose (same rules as registration) and logs the account out on every device. Returns `{ message }`. |
| `POST /api/admin/users/:id/deactivate` | Admin | `{ confirm: true }` | The account can't log in and is logged out everywhere; its orders and data stay. Refused without `confirm: true` (the second confirmation) and for your own account. Returns `{ user }`. |
| `POST /api/admin/users/:id/reactivate` | Admin | — | Lets a deactivated account log in again. Returns `{ user }`. |
| `DELETE /api/admin/users/:id` | Admin | `{ confirm: true }` | Deletes the account with all its orders, cart, sessions and Expert Advice posts. Can't be undone. Refused without `confirm: true` and for your own account. Returns `{ message, deleted_orders }`. |

### Expert Advice (`/api/discussion`)

A board where users ask questions and others answer them. Anyone can read it; everything else needs a login. Each question and answer has an `author_badge`, worked out from the author's account: `"staff"` for employees and admins, `"expert"` for customers whose account type an admin set to business or city, and `null` for personal accounts. Posts an admin removed don't appear, and their routes answer 404 as if they didn't exist (a removed question hides its answers too). Titles are at most 150 characters, question details and answers at most 2,000, and report reasons at most 300. Questions are `/api/discussion/:id`; answers have their own routes under `/api/discussion/answers/:id` (`server.js` mounts those first, so `answers` is never read as a question id).

| Route | Who | Body | Does |
|---|---|---|---|
| `GET /api/discussion` | Everyone | — | `{ questions }`, newest first: `id, title, created_at, author_username, author_badge, answer_count`. |
| `GET /api/discussion/:id` | Everyone | — | `{ question }` with `body`, `is_mine`, `reported_by_me` and its `answers`, most upvoted first, each with `upvotes`, `is_mine`, `upvoted_by_me`, `reported_by_me`. For guests the `_mine` / `_by_me` fields are `false`. |
| `POST /api/discussion` | Logged in | `{ title, body }` | Asks a question. Both are trimmed and required. Returns 201 `{ question: { id } }`. |
| `DELETE /api/discussion/:id` | The author | — | Deletes your own question for good, with its answers. Someone else's → 403. Returns `{ deleted: true }`. |
| `POST /api/discussion/:id/answers` | Logged in | `{ body }` | Answers a question. Returns 201 `{ answer: { id } }`. |
| `POST /api/discussion/:id/report` | Logged in | `{ reason? }` | Reports a question to the admins. Not your own (400), and once per person (409). Returns 201. |
| `DELETE /api/discussion/answers/:id` | The author | — | Deletes your own answer for good. Someone else's → 403. |
| `POST /api/discussion/answers/:id/vote` | Logged in | — | Upvotes an answer (again changes nothing). Not your own (400). Returns `{ upvotes, upvoted_by_me: true }`. |
| `DELETE /api/discussion/answers/:id/vote` | Logged in | — | Takes back your upvote. Returns `{ upvotes, upvoted_by_me: false }`. |
| `POST /api/discussion/answers/:id/report` | Logged in | `{ reason? }` | Reports an answer, with the same rules as reporting a question. |

### Admin reports (`/api/admin/discussion/reports`)

Admins handle reported posts. Removing a post hides it from the board but keeps it in the database, so it can be restored. In the routes below, `:type` is `questions` or `answers`.

| Route | Who | Body | Does |
|---|---|---|---|
| `GET /api/admin/discussion/reports?view=open` | Admin | — | `{ posts }` with reports still waiting, newest report first. Each post has `type` (`question` / `answer`), `id`, `question_id`, `question_title`, `body`, `author_username`, `open_report_count` and the `reasons` given. `view=removed` lists removed posts instead. Answers to a removed question are left out of both lists until the question is restored, since they're hidden with it. |
| `POST /api/admin/discussion/reports/:type/:id/remove` | Admin | — | Hides the post and resolves its waiting reports. Works on any post, reported or not. Already removed → 400. |
| `POST /api/admin/discussion/reports/:type/:id/restore` | Admin | — | Puts a removed post back on the board. Not removed → 400. |
| `POST /api/admin/discussion/reports/:type/:id/dismiss` | Admin | — | Dismisses the post's waiting reports and keeps it on the board. Returns `{ dismissed }` (how many). None waiting → 400. |

### Notifications (`/api/notifications`)

The logged-in user's own in-site notices (guests get 401). Nothing here creates a notice: the order and Expert Advice routes do that through `server/notifications/notify.js`:

| Event | Who is told | How |
|---|---|---|
| An order is placed | The customer | In-site and SMS ("We got order #12. It will be ready for pickup Fri, Jan 1.") |
| An order is placed | Every active employee and admin, except the one who placed it | In-site ("New order #12 from alice, for pickup Fri, Jan 1.") |
| Staff move an order to another status | The customer | In-site and SMS ("Order #12 is ready for pickup.") |
| An order is cancelled, by the customer or by staff | The customer | In-site and SMS ("You cancelled order #12." / "Order #12 was cancelled by the store. …") |
| Someone answers a question (not their own) | The person who asked it | In-site only ("bob answered your question "…".") |

A refused change (a bad status, someone else's order) sends nothing, and a failure while notifying is logged without undoing the order change. Each notice is `{ id, message, order_id, question_id, created_at, read }`; it links to at most one order or question, and is deleted with it.

| Route | Who | Body | Does |
|---|---|---|---|
| `GET /api/notifications` | Logged in | — | `{ notifications, unread }`: your 50 newest notices, newest first, and how many of all your notices are unread. |
| `GET /api/notifications/unread-count` | Logged in | — | `{ unread }`, for the navbar's count. |
| `POST /api/notifications/:id/read` | Logged in | — | Marks one of your notices read (again changes nothing). Someone else's or a missing one → 404. Returns `{ unread }`. |
| `POST /api/notifications/read-all` | Logged in | — | Marks all of yours read. Returns `{ marked, unread: 0 }`. |

## Project files

### Root
| File | Contents |
|---|---|
| `PROPOSAL.md` | The approved project proposal. This file is never changed. |
| `README.md` | This file: project overview, setup, how to run, file guide. |
| `CLAUDE.md` | Instructions for Claude Code: course requirements, business rules, code conventions, workflow. |
| `package.json` | The project's single package file: dependencies for client and server, plus the npm scripts. |
| `package-lock.json` | The exact package versions `npm install` installs. Created by npm; never edited by hand. |
| `.env.example` | Template for `.env`, which holds the database URL, ports and the admin login `npm run migrate` creates. `.env` itself is never committed. |
| `.gitignore` | Files kept out of git: `node_modules/`, `.env`, the private docs, `.claude`, and build output. |

### Docs (`docs/`)
| File | Contents |
|---|---|
| `features_to_add.md` | Feature ideas beyond the approved proposal. |
| `instructions.md` | The course's assignment text. Kept locally only; it is gitignored and not in the repo. |

### Server (`server/`)
| File | Contents |
|---|---|
| `server.js` | Creates the Express app, adds middleware, mounts the API routes, serves the Handlebars page that loads React, and starts the hourly cleanup of cancelled orders (`jobs/cancelledOrderCleanup.js`). |
| `db/connection.js` | PostgreSQL connection pool. `DATE` columns come back as plain `"YYYY-MM-DD"` strings so they never shift by a day. |
| `migrate.js` | Migration runner (`npm run migrate`). Applies each new `.sql` file in `migrations/` once, in order, and records it in a `schema_migrations` table. Then sets up the test data: `test-data/load-catalog.js` and `test-data/create-admin.js`. |
| `migrations/001_languages_users_sessions.sql` | `languages` (seeded with English and Spanish), `users` (role: customer, employee or admin; required phone, optional email, account type, language), and `sessions`. |
| `migrations/002_catalog.sql` | `size_codes` (seeded with the code → inch table), `categories`, `items`, and `item_variants`. |
| `migrations/003_cart_orders.sql` | `cart_items`, `orders` (status, pickup date, cancellation), and `order_items`. |
| `migrations/004_notifications.sql` | `notifications` for in-site notices. |
| `migrations/005_case_insensitive_username_email.sql` | Makes usernames unique ignoring case (`Logan` and `logan` can't both exist), lets accounts share an email, and indexes emails for case-insensitive lookup. |
| `migrations/006_item_images.sql` | Adds `items.image_file`: an optional picture file name (see "Item pictures"). |
| `migrations/007_sessions_24_hours.sql` | Logins last 24 hours instead of 7 days: changes the `sessions.expires_at` default and shortens sessions that already exist. |
| `migrations/008_expert_advice.sql` | The Expert Advice board: `questions` and `answers` (each with `removed_at` / `removed_by` for admin removal), `answer_votes` (one upvote per person per answer), and `reports` (on a question or an answer, once per person, resolved by an admin). |
| `migrations/009_language_names.sql` | Language names, which admins can now add and rename, are unique ignoring case (an index on `LOWER(name)`) and 1–50 characters. |
| `migrations/010_notification_links.sql` | Lets a notice link to an Expert Advice question (`notifications.question_id`, deleted with the question) as well as an order, and never to both. |
| `migrations/011_catalog_editing.sql` | For the catalog editor: `categories.active` (hide a category and everything in it), names unique ignoring case (categories; items within a category; size labels within an item), and length limits (categories 1–50 characters, items and size labels 1–100). |
| `migrations/012_stock_lengths.sql` | Pipe lengths: the `item_lengths` table (an item's stock lengths, like "100 ft roll" and "300 ft roll"; every size comes in each), `items.allows_custom_length` (cut to length moves from each size to the whole item), and `length_id` on cart and order lines (a line has a stock length or a custom length, never both). Also converts the old test catalog if it was loaded: the cut-to-length PVC sizes' cart and order lines move to the matching PVC Pipe size, the old "Schedule 40 PVC, Cut to Length" item is hidden, each pipe item gets the length from its old name, and the items are renamed (PVC Pipe, Poly Pipe, Sewer & Drain Pipe, Corrugated Drainpipe). |
| `controllers/auth.js` | `/api/auth` routes: register (always creates a personal customer account; phone required, email optional), login (refuses deactivated accounts), logout, and get current user with their role. |
| `controllers/categories.js` | `/api/categories` routes (public): list categories, and list the orderable items in one category. |
| `controllers/items.js` | `/api/items` route (public): one item with its active variants and lengths. |
| `controllers/adminUsers.js` | `/api/admin/users` routes (admins only): account management. See "API reference". |
| `controllers/profile.js` | `/api/profile` routes for the logged-in user's own account (guests get 401). See "API reference". |
| `controllers/languages.js` | `/api/languages` route (public): the active languages, for account forms. |
| `controllers/adminLanguages.js` | `/api/admin/languages` routes (admins only): list, add, rename, hide or show, and move languages. See "API reference". |
| `controllers/cart.js` | `/api/cart` routes for the logged-in user's own cart (any role; guests get 401): view, add, change quantity, remove a line, empty. Checks quantities, lengths (a stock length or whole feet) and ownership. See "API reference". |
| `controllers/orders.js` | `/api/orders` routes for the logged-in user's own orders (any role; guests get 401): pickup window, place an order, list and view their orders, cancel by the customer rules. Checks the pickup date and ownership. See "API reference". |
| `controllers/staffOrders.js` | `/api/staff/orders` routes (employees and admins only): every order with customer details, change status one step at a time, cancel by the staff rules. See "API reference". |
| `controllers/questions.js` | `/api/discussion` routes for the Expert Advice board: list and read questions (public), and ask, delete your own, answer and report (logged in). See "API reference". |
| `controllers/answers.js` | `/api/discussion/answers` routes (logged in): delete your own answer, upvote or take back an upvote, report. See "API reference". |
| `controllers/adminReports.js` | `/api/admin/discussion/reports` routes (admins only): list reported or removed posts, and remove, restore or dismiss the reports on one. See "API reference". |
| `controllers/adminCategories.js` | `/api/admin/catalog/categories` routes (admins only): list, add, rename, hide or show and move categories, and list one category's items. See "API reference". |
| `controllers/adminItems.js` | `/api/admin/catalog/items` routes (admins only): add an item, read one with its sizes and lengths, rename, move to another category, hide or show, turn cut to length on or off, move up or down, and upload or remove its picture (read with `express.raw()`). See "API reference". |
| `controllers/adminVariants.js` | `/api/admin/catalog/variants` routes (admins only): add a size, change it, hide or show it, move it up or down. Checks size codes and labels. See "API reference". |
| `controllers/adminLengths.js` | `/api/admin/catalog/lengths` routes (admins only): add an item's stock length, rename it, hide or show it, move it up or down. See "API reference". |
| `controllers/notifications.js` | `/api/notifications` routes for the logged-in user's own notices: list, unread count, mark one or all read. See "API reference". |
| `models/users.js` | Database functions for users and sessions. Expired sessions and deactivated accounts are never treated as logged in, and expired sessions are deleted whenever someone logs in. Profile: `findProfile`, `updateProfile` (writes only email, phone and language). Admin account management: `listUsers` (with role, active and search filters), `findUserForAdmin`, `createUserByAdmin` (any role, unlike `createCustomer`), `updateUserByAdmin`, `resetPassword` (new password and log out everywhere, in one transaction), `deactivateUser` (also logs out everywhere), `reactivateUser`, `deleteUser` (the foreign keys remove the account's orders, cart, sessions, notifications and Expert Advice posts). |
| `models/catalog.js` | Read-only catalog queries for customers. Only shown categories, items, variants and lengths are returned (a hidden category hides everything in it); items with no active variants are left out. |
| `models/adminCatalog.js` | Catalog queries for the admin editor, hidden things included: list, find, add, rename, hide or show, and move categories, items (also `moveItemToCategory`, `setItemImage`) sizes (`createVariant`, `updateVariant`, `listSizeCodes`) and lengths (`createLength`, `renameLength`, `setItemCutToLength`), plus the "name taken" checks. Moving uses one helper, `moveInList`, which swaps a row with its neighbour and renumbers `sort_order` in one transaction. |
| `models/languages.js` | Language queries: `listActiveLanguages` and `isActiveLanguage` (hidden languages are left out; "No preference" is `language_id = NULL`, not a row). For admins: `listAllLanguages` and `findLanguage` (with `account_count`), `languageNameTaken` (ignoring case), `createLanguage` (at the bottom), `renameLanguage`, `setLanguageActive`, and `moveLanguage`, which swaps a language with its neighbour and renumbers `sort_order` 1, 2, 3… in one transaction. |
| `models/cart.js` | Cart queries, always limited to one user's rows. Lines that can't be ordered any more (their size, item, category or length was hidden, or cutting was turned off) are kept and marked `available: false`; `CART_LINE_AVAILABLE_SQL` is that rule, shared with `models/orders.js`. |
| `models/board.js` | Expert Advice queries: questions, answers, upvotes and reports, plus the admin functions (`listPostsForAdmin`, `removePost` which also resolves the post's reports in one transaction, `restorePost`, `dismissReports`). Each author's badge is worked out in SQL from their role and account type. Removed posts are left out of everything except the admin functions. |
| `models/orders.js` | Order queries. `createOrderFromCart` creates the order, copies the cart into `order_items` and empties the cart in one transaction. `listOrdersForUser` and `listAllOrders` (the staff queue); `findOrderById` and `listOrderItems` for one order; `updateOrderStatus` and `cancelOrder` (each only changes the order if its status hasn't changed since it was read); `deleteExpiredCancelledOrders` (deletes orders cancelled more than 2 days ago, with their lines). Every order it returns has `deletes_at`, worked out in SQL from one `CANCELLED_ORDER_LIFETIME` interval. |
| `models/notifications.js` | Notice queries, always limited to one user's notices: `createNotification`, `notifyActiveStaff` (one notice for every active employee and admin, optionally leaving one out), `listNotifications`, `countUnread`, `markRead` and `markAllRead`. |
| `notifications/notify.js` | Decides who is told what: `notifyOrderPlaced`, `notifyStatusChanged`, `notifyOrderCancelled` (in-site notice plus SMS for the customer; a notice for staff on new orders) and `notifyNewAnswer` (in-site only, for the asker). The order and Expert Advice controllers call these after saving a change; a failure is logged, never sent back as an error. |
| `notifications/sms.js` | `sendSms(phone, text)`: text messages, for now printed to the server console as `[SMS to 5551110001] Logan's Plumbing: …`. To send real texts (e.g. with Twilio), write another provider with the same `send(phone, text)` and set it in `provider`; nothing else changes. |
| `jobs/cancelledOrderCleanup.js` | The 2-day cleanup of cancelled orders. `startCancelledOrderCleanup()` (called by `server.js`) runs `cleanUpCancelledOrders()` once at startup and then every hour; it logs which orders it deleted, and logs a database error instead of crashing the server. |
| `middleware/auth.js` | `loadUser` (attaches the logged-in user, including role, to each request) and `requireAuth` (returns 401 if not logged in). `isStaff` (true for employees and admins) and `requireStaff` (401 if not logged in, 403 if not staff). `requireAdmin` (401 if not logged in, 403 if not an admin). |
| `middleware/notFound.js` | `apiNotFound`: answers any `/api` URL that no route handled with a JSON 404 instead of the React page. |
| `middleware/errors.js` | `apiErrorHandler`: turns errors in `/api` requests (a body that isn't valid JSON, a body over 100 KB, an uploaded picture over 5 MB, anything unexpected) into `{ error }` JSON instead of Express's HTML error page. |
| `utils/phone.js` | `normalizePhone`: turns any typed US phone format into the 10 digits stored in the database. |
| `utils/orderRules.js` | The cancel rules shared by both order controllers: `CUSTOMER_CANCELLABLE`, `STAFF_CANCELLABLE`, and `cancelProblem` (the error message, or `null` if the order can be cancelled). |
| `utils/postText.js` | Text limits for the Expert Advice board (`MAX_TITLE_LENGTH`, `MAX_BODY_LENGTH`, `MAX_REASON_LENGTH`, matching migration 008) and the checks `readRequiredText` and `readReason`, which each return `{ value }` (trimmed) or `{ error }`. The catalog editor uses `readRequiredText` for names too. |
| `utils/itemImages.js` | Uploaded item pictures: `detectImageType` (JPEG, PNG or WebP, from the file's first bytes), `saveItemImage` (into `client/public/images/items/` as `item-<id>-<time>.<ext>`), `deleteUploadedImage` (only files named that way; never throws), and the limits `MAX_IMAGE_BYTES` (5 MB) and `IMAGE_TYPES`. |
| `utils/ids.js` | `parseId`: checks that a route's `:id` is a positive whole number, so bad ids get a 400 instead of a database error. |
| `utils/accountFields.js` | `checkEmail`, `checkPhone`, `checkLanguage`: account field checks shared by admin account management and profile editing. Each returns `{ value }` or `{ error }`. `checkLanguage` takes the account's current language too, so an account can keep a language that has since been hidden. |
| `utils/passwords.js` | The 72-byte password limit (bcrypt's limit), shared by registration, login and admin password resets: `MAX_PASSWORD_BYTES`, `isPasswordTooLong`. |
| `utils/numbers.js` | `parseWholeNumber`: checks that a request-body value (like a quantity or length) is a positive whole number. |
| `utils/pickupDates.js` | The pickup-date rules (no Sundays; same day before noon, else the next pickup day; Sunday orders start Tuesday; at most 14 days out), in the server's local time: `earliestPickupDate`, `latestPickupDate`, `checkPickupDate`. |
| `test-data/catalog.sql` | The test catalog (categories, items, variants, pipe lengths, and the fittings' pictures). See "Test data" above. |
| `test-data/load-catalog.js` | `loadTestCatalog`, called by `migrate.js`: runs `catalog.sql` in one transaction, only if the catalog has no categories yet. |
| `test-data/create-admin.js` | `createFirstAdmin`, called by `migrate.js`: creates the admin account from `ADMIN_USERNAME` and `ADMIN_PASSWORD` in `.env`, unless that username is taken. See "Test data" above. |
| `views/index.handlebars` | The only server-rendered page; it loads the React app. |

### Client (`client/`)
| File | Contents |
|---|---|
| `vite.config.js` | Vite configuration. |
| `src/main.jsx` | React entry point; wraps the app in the router, the auth provider, the cart-count provider and the notification-count provider. |
| `src/App.jsx` | Root component; defines the client-side routes (see "Pages" below). |
| `src/index.css` | All the styles, in one plain CSS file. The copper and slate color scheme, the corner sizes and the heading font are CSS variables in the `:root` block at the top, so every color is set in one place. `@media (max-width: 720px)` rules adjust the layout for phones. |
| `src/utils/storeInfo.js` | The store's name, address, phone, email, hours and the Contact page text, shared by the Home, Contact and order pages. **Placeholders**: replace them with the real details (the parts marked FILLER are sample text). |
| `src/utils/api.js` | `api(path, { method, body, file })`: calls the Express API (`body` is sent as JSON; `file`, used for item picture uploads, is sent as the request body itself with its own Content-Type), returns the JSON, and throws an `Error` with the server's `{ error }` message if the request fails. Every page uses it. On a 401 (the login ended on the server) it sends a `session-ended` event, so the app forgets the user. |
| `src/utils/orderStatus.js` | Order status names and rules (one step forward or back for staff; who can cancel when), used to decide which buttons to show. The server enforces the same rules. |
| `src/utils/accounts.js` | Role and account type names (`ROLES`, `ACCOUNT_TYPES` and their labels), and helpers for the admin account forms: `accountToForm`, `formToRequest`, `BLANK_ACCOUNT_FORM`, `passwordProblem` (empty, or the two boxes don't match). |
| `src/utils/phone.js` | `formatPhone` ("5551110001" → "(555) 111-0001") and `phoneHref` (a `tel:` link). |
| `src/utils/dates.js` | `formatDate` ("Wed, Dec 16"), `formatDateTime` ("Dec 15, 9:42 AM"), `localDateString` (today, or a day counted from today, as "YYYY-MM-DD" in the browser's time zone) and `isSunday`. |
| `src/contexts/AuthContext.jsx` | Holds the logged-in user for the whole app. Clears it when `api()` reports a 401, so an expired or ended session shows as logged out and pages that need a login go to the login page. Also holds `loginMessage`, a one-time note for the login page (set after a password change). |
| `src/contexts/CartContext.jsx` | Holds `cartCount`, how many lines are in the logged-in user's cart, for the navbar's cart icon. Loaded when someone logs in; the item page and the Cart page update it from the cart each change returns. |
| `src/contexts/NotificationContext.jsx` | Holds `unread`, how many of the logged-in user's notices are unread, for the navbar. Checks the server on every page change and once a minute while someone is logged in; the Notifications page sets it from what its requests return. |
| `src/hooks/useAuth.js` | Hook for reading the auth context. |
| `src/hooks/useCart.js` | Hook for reading the cart count: `{ cartCount, setCartCount }`. |
| `src/hooks/useNotifications.js` | Hook for reading the unread notification count: `{ unread, setUnread }`. |
| `src/hooks/useRequireUser.js` | Hook for pages that need login; sends guests to the login page, which brings them back afterwards. |
| `src/hooks/useApiData.js` | Hook that loads a GET route when a page shows: `{ data, error, loading, reload }`. `reload()` loads it again (the Order Queue's Refresh button). |
| `src/components/Navbar.jsx` | Navigation bar on every page. "Logan's Plumbing" on the left (the small elbow logo on narrow screens) links to the home page. Shows links for the user's role (everyone gets Catalog, Advice and Contact) and highlights the current page. Admins get an **Admin ▾** menu with the admin pages (Accounts, Languages, Catalog), underlined on any `/admin` page. Logged-in users get a cart icon with the number of lines in their cart (0 included), and their name ("Hi, AdminUser ▾") opens a menu with Notifications, Settings (`/profile`), My Orders and Log out. When they have unread notices, a copper count sits on the corner of their name and next to Notifications in the menu (on phones, on the Menu button too while the menu is closed). Both menus are one `NavMenu` component: they close on picking an item, a click elsewhere or Esc. On phones and narrow windows (820px and under) the links fold behind a Menu button, the cart icon stays in the top bar, and "Admin" and the name are rows in the opened menu that show or hide their items under them. |
| `src/components/OrderCard.jsx` | One order as a tappable card linking to its page: number, status badge, pickup date, item count and when it was placed; a cancelled order also says when it will be deleted. Used by My Orders and the Order Queue, which also shows the customer's username, phone and language (`showCustomer`). |
| `src/components/StaffOnly.jsx` | Wraps the staff pages: guests go to the login page, customers see "Only store staff can see the order queue.", and only employees and admins get the page (the server checks too). |
| `src/components/StoreHours.jsx` | The store's hours as a small table, shared by Home and Contact. |
| `src/components/AuthorBadge.jsx` | The author's badge on Expert Advice posts, shown in each question's and answer's top right corner, from the server's `author_badge`: "✓ Verified expert" (green) or "Store staff" (slate), or nothing. |
| `src/components/AdminOnly.jsx` | Wraps the admin pages: guests go to the login page, other roles see a message ("Only admins can manage accounts." unless the page passes its own `message`), and only admins get the page (the server checks too). |
| `src/components/AccountCard.jsx` | One account as a tappable card in the admin list: username, role and account type, a Deactivated badge, phone, email and order count. |
| `src/components/AccountFields.jsx` | The phone, email, role, account type (customers only) and language fields, shared by the New account form and the account page. |
| `src/components/LanguageSelect.jsx` | The language menu used by Profile and the account forms: "No preference", then the active languages in the admins' order, plus the account's own language marked "(no longer offered)" if an admin has hidden it. It's drawn only once the list has loaded, so the saved choice shows as selected. |
| `src/components/MoveButtons.jsx` | The ▲ / ▼ buttons that move a row up or down a list, disabled at the ends, on the catalog editor pages. |
| `src/components/RenameForm.jsx` | A rename box with Save and Cancel, shown in place of a name on the catalog editor pages. It shows the server's error under the box and stays open if the save fails. |
| `src/components/NewPasswordFields.jsx` | "New password" and "Type it again" boxes, for creating an account, resetting a password (admins) and changing your own (Profile). |
| `src/components/ConfirmDialog.jsx` | The in-page confirmation box (an HTML `<dialog>`) used before deactivating or deleting an account, and before deleting your own question or answer on the Expert Advice board. Esc or Cancel closes it; only its confirm button sends the request. |
| `src/pages/` | One component per route (see "Pages" below). |
| `src/assets/` | Images. `logo.svg` is the full logo (a copper pipe elbow around "LP", with the store name) on the Home page; `logo-mark.svg` is just the elbow and LP, in lighter colors for the dark navbar, shown there instead of the name on narrow screens. |
| `public/images/items/` | Item pictures, served as `/images/items/<file>` (see "Item pictures"): the test catalog's fitting drawings (`pvc-*.svg`, `poly-*.svg`) and pictures admins upload. Vite serves `public/` as-is and copies it into the production build. |

#### Pages
Links to `/login` pass the page to return to as navigation state (`<Link to="/login" state={{ from: "/items/4" }}>`), so after logging in or registering you land back where you were.

| Route | File | Who | Shows |
|---|---|---|---|
| `/` | `Home.jsx` | Everyone | Welcome, main buttons for the user's role (guest: catalog, log in, register; customer: catalog, cart, orders; staff: order queue, catalog, and accounts for admins), "How ordering works" for guests and customers, and the store's address and hours. |
| `/login`, `/register` | `Login.jsx`, `Register.jsx` | Guests | Log in, or create a personal customer account. |
| `/catalog` | `Catalog.jsx` | Everyone | The categories. |
| `/catalog/:categoryId` | `CategoryItems.jsx` | Everyone | The items in one category. |
| `/items/:itemId` | `ItemDetail.jsx` | Everyone (ordering needs login) | One item's picture (or a "No picture yet" box), a **Size** menu, and a form to add it to the cart. Pipe also gets a **Length** menu: its stock lengths (e.g. "100 ft roll", "300 ft roll") and, if it can be cut, **Custom length (cut to order)**, which shows a box for whole feet. An item with just one stock length says "Comes as a …" instead. Then quantity. Guests get a link to log in. Admins also get an **Edit item** button next to the name, which opens the item in the catalog editor. |
| `/cart` | `Cart.jsx` | Logged in (any role) | The cart: change a line's quantity (saved when you leave the box or press Enter; invalid numbers aren't sent), remove a line, or empty the cart (asks once more). Lines an admin has hidden (or whose length was hidden, or whose item can no longer be cut) are marked unavailable and must be removed before ordering. Below it, checkout: a pickup date limited to the allowed range (Sundays refused), optional notes up to 500 characters, and Place order, which goes to the new order's page. |
| `/orders` | `MyOrders.jsx` | Logged in (any role) | The user's own orders as cards: "Active orders" (Submitted, In Progress, Ready; soonest pickup first; Ready shows "Ready for pickup") then "Past orders" (Picked Up, Cancelled; newest first). Each card opens the order. With no orders, a link to the catalog. |
| `/orders/:orderId` | `OrderDetail.jsx` | Logged in: customers their own orders, staff any order | One order: progress steps (Submitted → In Progress → Ready → Picked Up, or a "Cancelled on … " notice that also says when the order will be deleted), pickup date, when it was placed, the lines and notes. Staff also see the customer's username, phone (tap to call) and language, and get "Move to …" / "Back to …" buttons (Move to Picked Up asks once more, since it can't be undone). Cancel order (asks once more) for customers while Submitted or In Progress and for staff until Picked Up; a customer whose order is Ready is told to call the store. |
| `/contact` | `Contact.jsx` | Everyone | The store's details from `utils/storeInfo.js`: a short "about" paragraph, phone (tap to call) and email, hours, address with directions and a Google Maps link, and "How we can help" topics. |
| `/discussion` | `AdviceBoard.jsx` | Everyone | The Expert Advice board (navbar link "Advice"): every question as a card, newest first, with its author, badge (in the card's top right corner), number of answers and when it was asked; each card links to `/discussion/:id`. Logged-in users get **Ask a question**, which opens `/discussion/new`. Guests see a "Log in to ask or answer a question" link that comes back here. Admins also get a **Reports** button (the admin Reports page). |
| `/discussion/new` | `AdviceAsk.jsx` | Logged in (any role) | Ask a question: Question (up to 150 characters) and Details (up to 2,000), with counters. **Post question** opens the new question's page (Back from there goes to the board, not this form); **Cancel** goes back to the board. Guests are sent to the login page, which brings them back here. |
| `/discussion/:questionId` | `AdviceQuestion.jsx` | Everyone | One question with its answers, most upvoted first, each with its author and date and the author's badge in its top right corner (line breaks people typed are kept). Logged-in users can answer with **Answer this question** at the bottom, which opens the answer box (Post answer or Cancel; it closes again after posting); upvote someone else's answer or take the upvote back (the ▲ button turns copper; guests and your own answers show only the count); **Report** someone else's question or answer, with an optional reason ("Reported. An admin will take a look." afterwards); and **Delete** their own question or answer, which asks once more in a dialog. Deleting your question goes back to the board with "Your question was deleted." |
| `/profile` | `Profile.jsx` | Logged in (any role) | Your own account: username, role and account type (never editable here) and when you joined. Customers edit their phone, email and language and press **Save** at the bottom; employees and admins see their details read only, since an admin manages them. **Change password** (everyone): current password, then the new one typed twice; afterwards every device is logged out, this one too, the login page says "Your password was changed. Please log in with your new password.", and logging in again returns here. |
| `/notifications` | `Notifications.jsx` | Logged in (any role) | Your 50 newest notices (name menu → Notifications), newest first. Unread ones have a copper edge, a dot and bold text. Tapping one marks it read and opens its order or question; **Mark all as read** (shown while any are unread) clears the rest. |
| `/queue` | `OrderQueue.jsx` | Employees and admins | Every order as cards with the customer's username, phone and language, grouped by pickup day: "Overdue" (unfinished orders whose pickup day has passed) first, then "Today", "Tomorrow" and later days, each with a count. Opens on orders still to do (Submitted, In Progress, Ready); the Status menu shows one status, Picked Up or Cancelled (most recent day first), or all orders, and is kept in the URL (`?view=`). Refresh reloads the list. Tapping a card opens the order page, where the status is changed. |
| `/admin/accounts` | `AdminAccounts.jsx` | Admins | Every account as cards, sorted by username: search (username, email or phone), Role and Status (active / deactivated) filters, all kept in the URL so Back returns to the same list. "New account" button. |
| `/admin/languages` | `AdminLanguages.jsx` | Admins | The languages accounts choose from (Admin menu → Languages), in menu order, each with how many accounts chose it. **Add a language** (it goes to the bottom); ▲ / ▼ to move one up or down; **Rename** (a box with Save and Cancel); **Hide** / **Show**. A hidden language is greyed out with a "Hidden" badge: it's no longer offered, but accounts that chose it keep it. Other roles see "Only admins can manage languages." |
| `/admin/catalog` | `AdminCatalog.jsx` | Admins | The catalog editor's first page (Admin menu → Catalog): every category in the order customers see them, each with its number of items. **Add a category** (it goes to the end); ▲ / ▼ to move one; **Rename**; **Hide** / **Show** (a hidden category is greyed out with a "Hidden" badge, and customers don't see it or anything in it). The name or **Items** opens the category's items. Other roles see "Only admins can edit the catalog." |
| `/admin/catalog/:categoryId` | `AdminCatalogCategory.jsx` | Admins | One category's items, hidden ones included, in the order customers see them: a small picture (an empty box when there's none), the name, its number of sizes ("3 sizes, 2 shown" when some are hidden), and badges for "Hidden" and "Not in the catalog" (shown, but with no size customers can pick). **Add an item** (it goes to the end); ▲ / ▼ to move one; **Hide** / **Show**. The name or **Edit** opens the item's page. A hidden category says so at the top. |
| `/admin/catalog/items/:itemId` | `AdminCatalogItem.jsx` | Admins | One item. At the top, whether customers can see it (and if not, why: the item or its category is hidden, or it has no shown size), with a link to its customer page. **Details**: name and category (Save details; moving it puts it at the end of the new category), and **Hide item** / **Show item**. **Picture** (optional): the current picture or "No picture yet", a file picker (JPEG, PNG or WebP, at most 5 MB, checked before sending) with **Upload**, and **Remove picture**. **Sizes**: every size with its store size codes ("Codes 3 x 1") and a Hidden badge; ▲ / ▼, **Edit** and **Hide** / **Show** on each, and **Add a size**. The size form has Size 1 and Size 2 menus ('1" (code 3)'; Size 2 needs Size 1), the label customers see (filled in from the sizes, e.g. `1" x ½"`, and still editable). **Lengths** (pipe; empty for everything else): the stock lengths every size comes in, each with ▲ / ▼, **Rename** and **Hide** / **Show**; **Add a length** (e.g. "300 ft roll"); and a **Can be cut to length** checkbox for the whole item. |
| `/admin/accounts/new` | `AdminAccountNew.jsx` | Admins | Create an account with any role: username (can't be changed later), password typed twice, phone, email, role, account type for customers, language. Opens the new account's page. |
| `/admin/accounts/:userId` | `AdminAccountDetail.jsx` | Admins | One account: when it was created, order count, whether it can log in. **Details** (phone, email, role, account type, language; Save changes). **Reset password** (typed twice; logs the account out everywhere). **Account access**: Deactivate or Reactivate, and Delete; Deactivate and Delete ask once more in a dialog. On your own account the role can't be changed and Deactivate and Delete aren't offered; resetting your own password logs you out. |
| `/admin/reports` | `AdminReports.jsx` | Admins | Reported Expert Advice posts, reached from the **Reports** button admins see on the board. **Waiting for review** (the default): each reported question or answer with its author, the question it belongs to, its text, how many reports and the reasons given; **Remove** hides it from the board (no confirmation, since Restore undoes it) and **Dismiss reports** keeps it. **Removed posts** (`?view=removed`): each removed post with when it was removed, and **Restore**. Refresh reloads the list. Other roles see "Only admins can review reported posts." |
| any other URL | `NotFound.jsx` | Everyone | "Page not found". |

## Changes from the proposal

`PROPOSAL.md` is kept exactly as it was approved. These are the places where the finished project differs from it, and why.

- **Name.** The proposal calls the store "Durk's Plumbing Supply" and the site "Durk's Online Ordering". The project now uses "Logan's Plumbing Supply" and "Logan's Plumbing Order Service".
- **Self-registration.** The proposal says there is no self sign-up. The app has a Register page (`/register`, `POST /api/auth/register`), but an account made there is always a `personal` customer account. Business and city accounts still need the store to verify them, and then an admin changes the account type. Only admins can create employee and admin accounts.
- **Staff order routes.** The proposal has one set of order routes, with `GET /api/orders` returning all orders for staff and `PATCH /api/orders/:id/status`. Instead:
  - `/api/orders` is always the logged-in user's own orders, for every role, since staff can place orders too.
  - Staff work on everyone's orders at `/api/staff/orders` (list, view, `PATCH /api/staff/orders/:id/status`, cancel).

  Each router checks one set of permissions and cancel rules, so customer and staff rules can't get mixed up.
- **Routes added.** `GET /api/orders/pickup-window` (the date range the checkout's date picker allows), `/api/profile` (profile editing and password change, a stretch feature), `GET /api/languages` (the language menu for account forms), and `/api/notifications` (reading and marking the in-site notices, a stretch feature). Notices also go to the person who asked an Expert Advice question when someone answers it.
- **Pipe lengths.** The proposal's stretch feature is custom cut lengths. Pipe also has stock lengths (`item_lengths`, migration 012), so one item like Poly Pipe can come in 100 ft and 300 ft rolls or be cut to length, picked from one Length menu instead of separate items.
- **Item pictures.** Items can have an optional picture (`items.image_file`, migration 006), which admins upload in the catalog editor. This wasn't in the proposal.
- **Catalog editor routes.** The proposal lists no routes for the admin catalog editor (a stretch feature). It's at `/api/admin/catalog/categories`, `/items`, `/variants` and `/lengths`, one router each.
- **Expert Advice board.** A question-and-answer board (migration 008, `/api/discussion`, `/api/discussion/answers`, `/api/admin/discussion/reports`) wasn't in the proposal. Answers from business and city accounts get a "Verified expert" badge, and answers from staff get "Store staff". Answers can be upvoted, questions and answers can be reported, and admins can remove reported posts.