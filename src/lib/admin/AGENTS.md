- Admin pages load only on approved devices: `adminDeviceGate` in `src/start.ts` returns a plain 404 to others and records the attempt; `authorize`, `getAdminMe`, `adminLogin` and the own-login functions re-check on the server, so hiding the page is never the only protection.
- Device records live in `catalog_items(kind='admin_devices')` (ids: random device id, `ip:<address>` blocks, `_state` once a device is approved), with an httpOnly secret cookie whose hash is stored; this works on both hosting versions without new tables.
- Until the first device is approved the page stays open and the first staff sign-in becomes that device, and the official email gets a signed one-time review link per new request; both prevent locking the owner out.
- cPanel copies `Admin access…` activity rows to `<app>/logs/admin-security.log` from `selfhost/backend/sb/hooks.js`.
- First-device bootstrap approval requires an active super admin, so limited staff cannot claim the first approved device.
- Catalog writes (save, import, backup restore) drop request keys starting with `_` and `stock_quantity`; the trash marker is carried over only from the stored row.

- Notification settings (Telegram bot token/chat ID, SMTP, alert switches, business email) live in `catalog_items(kind='private_settings', id='notifications')`, read only by server code and returned masked; blank fields fall back to the existing env/connection config so current alerts never break. cPanel `mail.js` reads the same row; Cloud cannot send SMTP, so the email test answers only on cPanel.
- Admin-set customer passwords go through the auth admin API (hashed there), are verified with a throwaway sign-in, then `revoke_user_sessions` signs the customer out everywhere (cPanel rpc revokes refresh tokens); admin accounts are excluded.

- Brand/category bulk Trash uses raw catalog JSON and restores ancestor categories with a child; products and associations are never rewritten, keeping both hosting versions compatible without schema changes.
- Admin catalog writes patch the cached `['admin','catalog']` list via `catalog-cache.ts` and refresh it in the background (never awaited); brand/category/settings writes read only their own kind (`loadCatalogKinds`), because the full catalog is megabytes.
- The admin device-gate preview bypass trusts only the request's own host (never `X-Forwarded-Host`), and the self-hosted build disables it entirely.
- Admin recovery links go only to the account's own email, or the official inbox for Super Admins (`recovery-route.ts`); a shared inbox must never be able to reset another person's admin account.
- Admin > Homepage Display lists and switches off the existing homepage fields (`top_enabled`, `show_on_home`, product `featured`) through `setHomepageDisplay`, which patches only that field (`src/lib/homepage-display.ts`); edit forms share the same fields and admin catalog cache, so there is no duplicate setting.
