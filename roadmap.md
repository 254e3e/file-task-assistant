- [x] Import Captain Marine website and original storefront layout; homepage and admin sign-in render.
- [x] Restore protected admin routes and Cloud schema/functions.
- [x] Provision requested Dihan username-only administrator login and verify sign-in and persistent dashboard access.
- [x] Restore dedicated quote and service/warranty routes with saved-document navigation fallback.
- [ ] Finish imported hydration warning and remaining image/font checks.
- [ ] Import sanitized catalog into Cloud and verify signed-in admin CRUD and mobile layouts.
- [ ] Import existing customer/order/user records (waiting for exports).
- [x] Telegram send-only order alerts working (user confirmed test order arrived).
- [ ] Wire owner new-order email to saved contact settings, customer pending email and customer accepted-order email; verify delivery (waiting for owned sender-domain setup and real test recipients).
- [ ] Verify cPanel deployment compatibility (current target requires an application server; hosting capabilities not supplied).

## Self-hosted cPanel package (Node.js + MySQL, identical design)
- [x] Audit backend usage (tables, rules, functions, sign-in, uploads, images, Telegram).
- [x] MySQL schema + data export from current backend.
- [x] Self-hosted backend layer (data API, sign-in, uploads, functions) in `selfhost/backend`.
- [x] Build script: Node.js build, local images, direct Telegram, no Google button.
- [x] Local end-to-end test on MySQL (shop, checkout, account, admin, uploads).
- [x] Docs (cPanel guide, API, security, migration report) + ZIP in Files.
- [ ] Real cPanel install, real SMTP email and real Telegram token test (waiting for the user's hosting and credentials).
