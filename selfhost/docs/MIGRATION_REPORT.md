# Migration and testing report

Date: 17 Nov 2026

## What was migrated

| Before (Lovable Cloud) | After (your cPanel) |
|---|---|
| Hosted server runtime | Node.js app (`app.cjs` → `server.js`) under cPanel Passenger |
| Managed Postgres database (22 app tables, 10 database functions, triggers, row-level security) | MySQL/MariaDB: 22 app tables + `auth_users`, `auth_refresh_tokens`, `storage_objects` (25 total), indexes, foreign keys; functions and triggers re-implemented in `sb/rpc.js` and `sb/hooks.js`; row-level security re-implemented in `sb/policy.js` |
| Managed auth (email + password) | Own auth service `sb/auth.js` (bcrypt, signed tokens, rotating refresh tokens, rate limits, reset/confirm emails over your SMTP) |
| Managed file storage (`catalog-images`) | Files on disk in `app/uploads/` served at `/uploads/...` |
| Images/fonts on the Lovable CDN (210 files) | Downloaded into `app/public/cdn/`; original paths like `/assets/...` and `/images/...` still work |
| Telegram via Lovable connector | Direct Telegram Bot API with your bot token |
| Live data | Exported to `database/data.sql`: orders, customers, admin account `dihan` (password unchanged), admin permissions, settings, notifications, activity logs |

The website and admin source code were not redesigned or rewritten. The build script only changes infrastructure settings (API address, build target, Telegram endpoint) in a temporary copy.

## Changes you will notice

- **Google sign-in button is hidden.** It relied on Lovable's sign-in broker. Customers and admins sign in with email/username + password. All existing accounts keep working.
- Without SMTP settings, new customers are signed in immediately after registering and "Forgot password" cannot send emails. Add SMTP to enable both.

## Tests performed (local MariaDB 11.4 + Node.js 22, production build)

Fresh install exactly as the guide describes: imported `schema.sql` + `data.sql`, `npm ci`, `.env`, `check` (25 tables connected), `create-admin`, started `app.cjs`.

| Area | Result |
|---|---|
| Production build of website + admin | Passed |
| Server startup, database connection | Passed |
| Direct loading / refresh of pages (`/`, `/shop`, `/product/...`, `/checkout`, `/my-account`, `/privacy-policy`, `/admin`, `/admin/orders`) | All 200; unknown page → 404 |
| Product page, add to cart, checkout with privacy checkbox, place order | Order saved in MySQL with order number, totals, status history, admin notification; incomplete checkout marked recovered |
| Customer register (via the website form), login, wrong password rejected, profile, addresses add/update/delete, password change, token refresh, logout, duplicate email rejected | Passed |
| Customer cannot see other customers' data, staff tables or run admin functions | Passed (blocked) |
| Admin login with username, all 25 admin pages | All loaded with no errors |
| Admin: bulk order status change | Passed (status history + activity log written) |
| Admin: image upload in Media Library | Passed (file saved in `uploads/`, served at `/uploads/...`) |
| Stock set/decrease (negative blocked), stock import, low-stock alert, coupons (duplicate code blocked), blocked contacts, order search, returns (quantity/refund rules), last Super Admin protection, user list | Passed |
| Telegram order message | Message built and sent to `api.telegram.org` with a fake bot (request intercepted) |
| Browser console / network | No failed requests; no calls to Lovable or Supabase servers (only Google Fonts, as before) |
| Search of production files for Lovable/Supabase runtime calls | None used at runtime. Remaining mentions are library text, the hidden Google sign-in helper, and an allow-list in the security header |

## Not tested here (needs your real accounts)

- Sending real emails through your `info@captainmarineuae.com` mailbox (SMTP code tested only up to configuration; no real mail was sent).
- Sending a real Telegram message with your real bot token.
- Running on your actual cPanel server (Passenger, Apache, AutoSSL). Tested locally with the same Node.js startup file.
- The `dihan` admin password (unknown to us; a temporary test admin was used and is not included in your data).

## Known behaviour carried over unchanged

- The wishlist sync request to `wishlist_items` returns "not found" exactly as on the current site (the wishlist is kept in the visitor's browser).
- A React hydration warning (#418) appears in the browser console on the current site too.

## After deployment

Once the site works on your domain and you have checked orders and admin, you can delete the Lovable project; the live site does not use it.
