# Current request — final standalone cPanel delivery
- [x] Re-run the complete app and self-hosted test suites and typecheck without changing app behaviour.
- [x] Build from current source with fresh catalog-only data, validate images/imports and compare with v59.
- [x] Extract the new ZIP into an independent directory, install into an empty local database and exercise storefront/admin workflows.
- [x] Compare loading performance against v59, verify brand sorting/search/reassignment and document verified limits.
- [x] Deliver the full v60 ZIP, checksum and verification report.

# Owner-only checks
- [ ] Real hosting TLS/proxy, SMTP delivery and visitor performance require the owner's cPanel environment.
- [ ] Previously imported missing-brand product assignments require unavailable source data.
