# Security checklist

## Built in

- [x] Passwords hashed with bcrypt; existing hashes migrated without exposing plain passwords.
- [x] Short-lived signed access tokens (1 hour) + rotating refresh tokens stored as SHA-256 hashes; logout revokes them.
- [x] Rate limits: signup 10/hour, login 20/15 min, password reset 5/hour, token refresh 120/15 min (per IP).
- [x] Permissions checked on the server for every data request (customer = own rows only; staff = per admin section view/edit; Super Admin protections).
- [x] The last active Super Admin cannot be disabled or demoted.
- [x] Server-only key (`SERVICE_ROLE_KEY`) never sent to the browser; browser requests can never act as the server.
- [x] No default admin password. First admin is created by you with `create-admin`; existing admin `dihan` keeps its current password.
- [x] Checkout totals are recalculated on the server; repeated submissions are de-duplicated; public forms are throttled.
- [x] Uploads: staff-only, image types only, 10 MB limit, safe generated file names, stored outside the database.
- [x] Database credentials and secrets only in `.env` (outside `public_html`).
- [x] Security headers kept: `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `Content-Security-Policy`.
- [x] Bearer-token API (no auth cookies), so cross-site request forgery does not apply to API calls.

## Do after deployment

- [ ] Use HTTPS only (AutoSSL + Force HTTPS Redirect).
- [ ] Set long random `JWT_SECRET` and `SERVICE_ROLE_KEY` (use `check`). Changing `JWT_SECRET` signs everybody out.
- [ ] Keep the app folder outside `public_html`; `.env` must never be downloadable.
- [ ] Remove `ADMIN_USERNAME` / `ADMIN_PASSWORD` from `.env` after `create-admin`.
- [ ] Use a strong admin password and give staff only the sections they need.
- [ ] The old test order "TEST ORDER (Lovable check)" is included in your data; mark it Cancelled in Admin → Orders or delete it in phpMyAdmin.
- [ ] Back up the database and `uploads/` regularly (cPanel → Backup).
- [ ] Keep Node.js updated in cPanel and re-run NPM Install after updates.

## Admin device approval
- Only approved devices can open `/admin`; every other device sees "page not found" and appears in Admin > Device Access as a request (also emailed to the official company email with a review link).
- Before any device is approved, the first admin who signs in becomes the first approved device. Do this right after installing.
- Security events are also written, one line each, to `logs/admin-security.log` in the app folder (outside the public web folder). Open it from cPanel File Manager.
