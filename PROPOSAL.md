# Final Project Proposal: Durk's Online Ordering

**Team:** Logan Mayhue (solo). I'm responsible for all design, development, testing, and documentation.\
**Submission:** Zip file that also includes some `.sql` files that can be run to fill the database with some test data to see the website in full. The app will be set up with the same commands as other assignments from this semester. Instructions on adding the test data, as well as all commands to set up the app, will be included in the `README.md` file.

## Project Overview
Durk's Plumbing Supply is an irrigation and plumbing supply store. Customers currently order parts in person or by phone, so employees pull parts while the customer waits, and phone orders for parts like a "3 × 2 reducing tee, slip × thread" are easy to mishear. This app lets customers build a parts order online and choose a pickup date, so employees can have the order ready when they arrive. There is no online payment and no pricing: customers pay in store at pickup.

## Target Audience
- **Customers** (contractors, cities, homeowners) browse the catalog, pick exact sizes/variants, and submit pickup orders.
- **Employees** see incoming orders sorted by pickup date and move them through statuses.
- **Admins** manage accounts (no self sign-up; customers are verified by the store first).

## Features and Scope
**Core**
- Login/logout with roles (guest, customer, employee, admin); guests can browse only.
- Catalog browsing by category, with store size codes shown as real pipe sizes (code `3` → `1"`).
- Cart saved in the database (persists across devices).
- Order submission with pickup-date rules: no Sundays, same-day before noon, next pickup day after noon, Sunday orders start Tuesday, at most 14 days out. Checked on the server.
- Order status flow `Submitted → In Progress → Ready → Picked Up`, plus `Cancelled`; customers view and cancel their own orders (before `Ready`).
- Employee order queue: filter by status, sort by pickup date, change status, see the customer's phone number and language.
- Admin account management: create, edit, deactivate, delete (with confirmation), reset passwords.

**Stretch**
- Admin catalog editor.
- In-site notifications, plus SMS messages printed to the console (built so a real provider like Twilio can be added later).
- Admin management of the language list.
- Automatic deletion of cancelled orders after 48 hours.
- Custom cut lengths for pipe.
- Customer profile editing and self-service password change.

**Scope:** The core is a complete ordering loop for all three roles (browse → cart → order → staff processing) over a relational schema. That's a solid solo project without being too large. The stretch features build on that loop without changing it, so they can be added or dropped depending on time.

## Technical Design
**Stack:** React SPA (Vite, React Router for client-side routing) → Express JSON API → PostgreSQL (`pg`). Express uses Handlebars only to serve the initial `index.hbs` page that loads the React bundle; React renders everything else.

**Main React views:** Home, Catalog (category → item → variant picker), Login, Contact, Cart/Checkout (pickup date + notes), My Orders, Order Detail, Staff Order Queue, Admin Accounts (list/create/edit).

**Main API endpoints (JSON):**
- `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `GET /api/categories`, `GET /api/categories/:id/items`, `GET /api/items/:id`
- `GET/POST/PATCH/DELETE /api/cart`
- `POST /api/orders`, `GET /api/orders` (own orders, or all for staff), `GET /api/orders/:id`, `PATCH /api/orders/:id/status`, `POST /api/orders/:id/cancel`
- `GET/POST/PATCH/DELETE /api/admin/users`

**Database tables:**  
`users` (role, phone, account type) → `languages`  
`sessions` → `users`  
`item_variants` → `items` → `categories` (each variant uses `size_codes`)  
`cart_items` → `users`, `item_variants`  
`orders` → `users`  
`order_items` → `orders`, `item_variants`  
`notifications` → `users`  

"→" : Left side of the arrow uses a reference to the right side of the arrow.

The database is central to the function of the app. It holds all the information about the catalog, user accounts and their roles/permissions, user orders and their statuses, and login sessions. Every page in the app has to read from or write to it.

## AI Use
- **Tool:** Claude Code will write most of the code, working from a `README.md` file that it keeps updated.
- **Verification:** I will review every change before committing it and ask Claude to explain anything I don't understand. I'll test each feature by hand in the browser for every role, including on a phone-sized screen.
- **What I'll learn:** How to use AI tools more effectively to plan and finish a full project, and understanding more fully how to use React as well as how it integrates with Express.
- **Risks / open questions:**
    - Modeling catalog items whose sizes don't share one format (single size, two sizes, size × length, colors).
    - Time zones and edge cases in the pickup-date rules. 
    - Securing cookie sessions with a JSON API.
    - Making sure I understand all the AI-written code well enough to explain it.
