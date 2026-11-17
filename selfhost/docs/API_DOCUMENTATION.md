# API documentation

All endpoints are served by the same Node.js app on your domain. The website and admin panel already use them; you do not need to call them manually.

The API under `/sb` follows the same request format the website used before (Supabase-compatible), so the frontend code did not need to change. It is implemented in `app/sb/` on top of MySQL.

## Authentication — `/sb/auth/v1`

| Method & path | Purpose |
|---|---|
| `POST /signup` | Register `{ email, password, data: { full_name, phone } }`. Returns a session when no email confirmation is required |
| `POST /token?grant_type=password` | Login `{ email, password }` → `{ access_token, refresh_token, expires_in, user }` |
| `POST /token?grant_type=refresh_token` | Refresh `{ refresh_token }` (refresh tokens rotate; old ones are revoked) |
| `GET /user` / `PUT /user` | Current user / update email, password or profile data |
| `POST /logout` | Revoke the session's refresh tokens |
| `POST /recover` | Send password-reset email (needs SMTP) |
| `GET /verify` | Email link target (signup confirmation, recovery, invite) |
| `GET /settings`, `GET /health` | Public auth configuration / health |
| `GET/POST /admin/users`, `GET/PUT/DELETE /admin/users/:id`, `POST /invite` | Server-only user management (service key) |

Access tokens are HS256 JWTs signed with `JWT_SECRET`, valid for 1 hour, sent as `Authorization: Bearer <token>`. Passwords are stored with bcrypt (cost 10; your existing hashes were migrated unchanged).

## Data — `/sb/rest/v1/<table>`

PostgREST-style queries over MySQL:

- `GET` with `select=`, filters (`eq, neq, gt, gte, lt, lte, like, ilike, in, is, cs, or=(...)`, JSON paths such as `billing->>email`), `order=`, `limit/offset` or `Range`, `Prefer: count=exact`.
- `POST` insert / upsert (`Prefer: resolution=merge-duplicates`, `on_conflict=`), `PATCH` update, `DELETE` delete; `Prefer: return=representation` returns rows.
- `POST /rpc/<function>` for: `is_staff, has_role, admin_permission, allow_submission, adjust_inventory, import_inventory, incomplete_checkout_stats, save_incomplete_checkout, convert_incomplete_checkout, submit_return, update_return_request`.

Every request is checked by `app/sb/policy.js`, which reproduces the original row-level permissions: anonymous visitors, signed-in customers (only their own rows) and staff (per admin section: view/edit). The database triggers of the original store (order numbering, order notifications, stock alerts, last-Super-Admin protection, profile creation) are in `app/sb/hooks.js`.

Catalog reads (`products`, `categories`, `brands`, `site_settings`) are answered by the website's built-in catalog service (`/local-sb/...`).

## Files — `/sb/storage/v1` and `/uploads/...`

| Method & path | Purpose |
|---|---|
| `POST /object/catalog-images/<path>` | Upload (staff with product edit permission). JPEG/PNG/WebP/GIF, max `UPLOAD_MAX_BYTES` (10 MB) |
| `DELETE /object/catalog-images` | Delete files |
| `POST /object/list/catalog-images` | List files |
| `GET /object/public/catalog-images/<path>` and `GET /uploads/<path>` | Public image URL |

Files are stored in `app/uploads/catalog-images/`.

## Website server functions

Pages, checkout, admin actions (orders, products, inventory, customers, coupons, settings, reports, etc.) are handled by the site's own server functions at `/_serverFn/...`. They validate input and check staff permissions on the server before reading or writing data, exactly as before.

## Error format

Errors return JSON `{ code, message, details, hint }` with HTTP 400 (bad input), 401 (not signed in / bad token), 403 (permission), 404, 409 (duplicate), 429 (rate limit) or 500.
