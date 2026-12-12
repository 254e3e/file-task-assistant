- Shareable cPanel ZIPs are built with `CATALOG_ONLY=1 export_data.py` data (catalog, stock, coupons, public settings only) and `build.mjs` fails if keys, the live backend address, source maps or customer/account rows ship; the first admin comes from `create-admin`, so no customer data or credentials ever leave Cloud.
- Collect hosted asset references from DATA_SQL as well as source imports; serve original `/__l5e/assets-v1/` URLs through local `/cdn/` to preserve existing database references. Never overwrite live data or uploads during updates.
- SMTP uses one pooled, pre-warmed connection with a 30s settings cache; order mails auto-retry only failures before the message body was sent, so nothing is sent twice.

- `build.mjs` refuses to run without DATA_SQL (CATALOG_ONLY export) and UPLOADS_SRC, because v34–v36 shipped without them and lost every DB-referenced logo/image under `public/cdn`.
- Never patch files into a built ZIP by hand: `build.mjs` renames the archived entry chunk and fails if any public file still imports `index-XCDTPWL2.js` (a hand-copied checkout chunk broke v39 checkout). Static text files are served brotli/gzip from an in-memory cache.
