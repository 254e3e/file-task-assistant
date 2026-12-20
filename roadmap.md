# Current request — safe one-time MySQL migration
- [x] Inspect existing schema, data sources and available media; preserve storefront and admin.
- [x] Add streamed empty-database-only import, independent counts verification, private backup and persistent media copy with no overwrite/delete.
- [x] Prepare full first-deployment and lightweight-update packages; preserve required fallback data and assets.
- [x] Exercise import, repeat protection, rollback, backup restore, 13,562 media hashes, 897 URLs, admin/brand/cart/checkout and loading comparison.
- [x] Document commands, environment variables, data sources, counts and verified limits; package deliverables.

# Waiting on owner
- [ ] Full existing cPanel business-data migration: requires its private database backup and private media backup; inspect actual schema/records before cutover.
- [ ] Real hosting HTTPS/proxy, SMTP OTP and Telegram delivery, watermark workload and visitor performance require owner staging/hosting.
- [ ] Previously missing-brand product assignments require unavailable original source data.
