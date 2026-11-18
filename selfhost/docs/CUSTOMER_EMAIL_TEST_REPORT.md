# Customer order email test report — 18 November 2026

## Root cause
The shipped v4 package contained SMTP for auth messages, but no order-confirmation call. Its checkout saved the order and sent Telegram only; its MySQL insert hook created in-app admin notifications and stock movements only. The user's working production admin emails could not be attributed to any admin-order SMTP function in the saved v4 code; production modifications are not available here.

## Changes
Self-hosted backend only: `sb/order-mail.js`, `sb/transaction-effects.js`, `sb/db.js`, `sb/hooks.js`, `sb/mail.js`; optional settings documented in `.env.example`. Tests in `sb/order-mail.test.js`. No checkout, admin UI, storefront bundle, Cloud configuration or database schema changes. No SQL migration required.

## Verified locally
Environment: actual extracted v4 Node.js storefront with updated backend modules, MariaDB 11.4, a local SMTP protocol receiver with authentication and selectable RCPT rejection. Local test addresses only; no messages sent to real people.

- Browser: shop → Add to Cart → checkout → billing email and privacy checkbox → Place Order → saved order number and invoice visible.
- Order 1: both admin and customer messages accepted and captured separately. Customer message matched saved order number, product, quantity, total AED 325.50, customer and pending status.
- Order 2: SMTP rejected admin with 550; customer message accepted; checkout succeeded.
- Order 3: SMTP rejected customer with 550; admin message accepted; checkout succeeded. Customer failure was logged with order number, EENVELOPE and SMTP 550, without credentials.
- Actual MySQL rollback after the insert hook: no saved order and no email.
- Fresh Node process invoked notifications for the previously saved order: both persistent receipts skipped resending.
- Eight Node regression tests cover checkout recipient, configurable admin recipient, order data, independent failures, safe error logging, concurrent duplicate prevention, uncertain-send protection and deferred effects.
- Original production storefront React hydration warnings (#418) were observed during browser navigation. Checkout and SMTP tests completed; no presentation change was made in this email-only update.

## Duplicate and delivery limits
Atomic private receipt files under `uploads/.order-mail` implement at-most-once attempts per order and recipient, including process restarts. An interrupted send may remain `sending` or `failed_or_uncertain`; it is not automatically retried because SMTP might already have accepted it. Preserve this folder on updates and backups. Manual investigation and explicit resend are needed for confirmed failures; this is not a guaranteed-delivery queue.

## Not verified
Real cPanel deployment, the owner's current modified server files, real SMTP account authentication, Gmail inbox/Spam placement, production Track Delivery and real Telegram delivery. A local SMTP acceptance is not proof of Gmail delivery. Use the Bengali update guide and place new real test orders after deployment.

## Package method
The complete v5 ZIP reuses the unchanged, previously built v4 website and media, overlays the tested self-hosted backend and updated source/docs, and preserves `app/server/node_modules/tslib`. Top-level installed dependencies, live settings and test data are excluded. This avoids rebuilding or changing the website design for a backend-only fix.