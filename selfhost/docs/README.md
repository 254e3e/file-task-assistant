# Captain Marine UAE — self-hosted package

**Fresh standalone installation (Bengali): `NEW_INSTALL_BN.md` (v59)** — use a new app folder and empty database, not a previous deployment. `FINAL_AUDIT_V59_BN.md` records this version's checks and limits. Older version-named reports are historical, not evidence for v59.
Also: `SECURITY_AUDIT_REPORT_BN.md` (what was checked and fixed, remaining risks), `BACKUP_GUIDE_BN.md`, `deployment/public_html.htaccess`, `configuration/.env.example`.
This package contains **no customer data, orders, passwords or admin accounts**: `data.sql` holds only products, categories, brands and website settings; create the first admin with the `create-admin` tool.

This is the existing Captain Marine UAE store, unchanged in design and features, packaged to run entirely on your own cPanel hosting:

- **Node.js application** (cPanel "Setup Node.js App") serves the website, the admin panel and the backend API.
- **MySQL / MariaDB** (cPanel "MySQL Databases") stores products settings, orders, customers, admins, coupons, reviews, returns, notifications and activity logs.
- **Uploads** are saved on your hosting in `app/uploads/`.
- After deployment nothing depends on Lovable or Supabase. You can delete those projects without affecting the live site.

## Already running on cPanel? (v2 update)

Read `UPDATE_GUIDE_BN.md` (Bengali, step by step). v2 fixes "Invalid checkout origin" behind the cPanel HTTPS proxy and
admin sign-in failures; no database changes, keep `.env`, `.runtime-secrets` and `uploads/`. Test results: `TEST_REPORT.md`.
Tools (cPanel > Setup Node.js App > Run JS script): `check`, `create-admin`, `install-database`, `test-email`, `test-telegram`.

## Folder layout

```text
captain-marine-cpanel/
  app/                      <- upload this to cPanel (Application root)
    app.cjs                 startup file for cPanel (Passenger)
    server.js               web server: website, /sb API, static files, uploads
    server/                 production build of the website + admin (server side)
    public/                 production build (browser files, images, fonts)
    sb/                     backend source: auth, database API, permissions, storage
    tools/                  install-database, create-admin, check
    database/               schema.sql (+ data.sql with your current data)
    uploads/                admin-uploaded images (keep when updating)
    package.json, package-lock.json, .env.example
  database/
    schema.sql              all tables, indexes and foreign keys
    data.sql                products, categories, brands, website settings (no customer data)
    migrations/001_initial.sql
  source/                   complete project source (frontend + selfhost backend + build script)
  CPANEL_DEPLOYMENT_GUIDE.md   step-by-step setup (Bengali)
  API_DOCUMENTATION.md
  SECURITY_CHECKLIST.md
  MIGRATION_REPORT.md
```

The frontend build and the server build live together in `app/` because the site renders pages on the server; there is no separate `frontend/dist` to host.

## Quick start

1. Create a MySQL database and user, import `database/schema.sql` then `database/data.sql`.
2. Upload `app/` to `/home/<user>/captainmarine-app`, copy `.env.example` to `.env` and fill it in.
3. cPanel → Setup Node.js App → Node 20+, root `captainmarine-app`, startup file `app.cjs` → Run NPM Install → Restart.

Full instructions: `CPANEL_DEPLOYMENT_GUIDE.md`.

## Scripts (cPanel "Run JS script")

| Script | What it does |
|---|---|
| `check` | Shows which settings are set, tests the database connection, prints fresh random secrets |
| `install-database` | Creates the tables (and imports `database/data.sql` if present) when the database is empty |
| `create-admin` | Creates or resets a Super Admin from `ADMIN_USERNAME` / `ADMIN_PASSWORD` in `.env` |
| `start` | Runs the server without Passenger (`node server.js`) |

## Rebuilding from source

The `source/` folder contains the project and `selfhost/build.mjs`. On a computer with Node.js 20+, install dependencies in `source/`, then run the build with `DATA_SQL` pointing to this package's catalog-only `database/data.sql`, `UPLOADS_SRC` to its `app/uploads`, and `CDN_SRC` to its `app/public/cdn`. The build requires those independent inputs and produces a fresh `app/` folder; no previous deployed app directory is used.

## Optional external services

| Service | Needed for | Settings |
|---|---|---|
| SMTP mailbox (e.g. info@captainmarineuae.com) | Forgot-password emails, signup confirmation emails | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` |
| Telegram Bot API | New-order alerts to Telegram | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` |
| FlagCDN | Country flags in enquiry forms | none |

Roboto fonts are bundled locally; no Google Fonts request is needed. The supplied hosting configuration enables text compression where mod_deflate is available; verify it on the actual host.

No payment gateway is configured in the current store (orders are placed as pending / pay later), so none is required.
