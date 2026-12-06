<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- Preserve the imported storefront's saved HTML and browser bundles behind TanStack server routes; they retain the source design while admin uses native React routes.
- Saved-document storefront routes need a client navigation fallback that reloads their server document; otherwise preview navigation renders a missing component instead of the imported design.
- Keep uploaded media as project-scoped asset pointers and redirect original image paths to their hosted assets to preserve legacy references.
- Use Lovable Cloud for all live commerce and identity data, with server-validated per-section staff access; missing historical exports remain tracked in the migration ledger.

## Self-hosted package
- `selfhost/` builds a cPanel Node.js + MySQL package from a temporary copy of this project (`node selfhost/build.mjs`); never patch app source for self-hosting — add infra-only patches in `build.mjs` so the Lovable app keeps working unchanged.
- `selfhost/backend/sb` emulates the backend API (data, sign-in, storage, functions, row rules) on MySQL; when tables, functions, triggers or access rules change in the app, mirror them in `schema.sql`, `rpc.js`, `hooks.js` and `policy.js`, or the self-hosted copy drifts.
- `selfhost/backend/server.js` derives the public https origin from `SITE_URL` (never from forwarded headers) and hands the website absolute URLs, because cPanel/Passenger terminates TLS and the app's same-origin checks would otherwise reject real visitors.
- Self-hosted `tools/safe-fetch.mjs` (loaded first via `tools/env.mjs`) swaps fetch for a node:http version and ignores the undici WebAssembly start-up failure when WebAssembly memory can't be allocated, because CloudLinux/cPanel 4 GB address-space caps otherwise crash the process on the first Headers/fetch use.
- Self-hosted ZIPs must keep `app/server/node_modules` (the server bundle's traced add-ons such as tslib) and leave out only `app/node_modules`; `build.mjs` builds and checks the ZIP because this sandbox's global node_modules hides the gap in local tests.
- Self-hosted order SMTP notifications register in insert hooks and run only after commit; the owner copy goes to the Contact `email` setting (cPanel env addresses are only a fallback); independent customer/admin atomic receipts under private `uploads/.order-mail` prevent resends across retries and restarts without a schema migration.
- Homepage product sections use `home_products` (featured falls back to best-rated when none flagged), brand selections use `home_brands`, and collection slides retain `home_collections` in existing catalog settings; reuse the settings permission and shared storefront selector so Cloud and self-hosted copies read the same configuration without schema changes.
- Brand-level `show_on_home` overrides legacy homepage selections; unedited brands retain the old selection, the first 24 checked brands are shown in display order, and the all-brands directory remains unfiltered.
- Product Trash uses existing catalog JSON deletion markers with product-authorized batched server functions; restore preserves raw associations, permanent deletion retains only a suppression tombstone to prevent bundled products resurfacing, and shared media/order/stock history is never removed.

- Website page editor grouping is presentation-only and preserves legacy field IDs and setting keys so saved storefront edits remain compatible.
- Header/footer presentation uses the shared `header_footer` catalog setting and a storefront add-on; contact and social edits reuse `contact` under existing settings access so both hosting versions stay compatible without schema changes.
- Quote/service forms save in the existing contact_messages inbox with private form-attachments; cPanel sends owner SMTP only after commit, keeping order notifications independent.
- Product Backup & Restore never writes or hides categories: exports default to products-only (category name/slug references, no category images) and restore maps products to existing categories by ID, then slug path, then name path. It builds and reads the ZIP in the browser (streamed export, indexed ZIP reading) and writes through owner-only batched server functions into the existing catalog_items, inventory_levels, catalog-images storage and admin_activity history; this stays within Worker limits and works unchanged on the self-hosted backend emulation without schema changes.
- Replacement verifies written product IDs and restores stock before retiring old products; missing categories or failed image uploads stop replacement, preventing a partial ZIP from clearing the existing catalog.
- Storefront Google sign-in loads through the tiny `public/customer-oauth.js` loader, which fetches minified `public/customer-oauth-impl.js` on idle only on sign-in pages, else on first use; keeps it off the critical path. Rebuild the impl from `src/legacy/customer-oauth.ts` with esbuild `--minify` if that source changes.
- The saved `/shop` document is pre-filled server-side with live category/brand filters and an inline guard hides the client's brief empty-filter frame; this removes the large mobile layout shift without editing the archived bundle.
- Server and route error pages silently reload up to twice within 30s before showing the error; brief preview wake-up/compile glitches heal while persistent failures still surface. The failed server-entry import is never cached.
- Admin section links preload route code on intent and share short-lived Query caches; keep mutation invalidation and server authorization intact to avoid redundant navigation reads without weakening access.
- Admin login presentation uses scoped form styles independent from authentication and dashboard styling so presentation edits cannot affect sign-in.
- Own-admin password updates verify a new password sign-in before reporting success and sign out only the verification session, preserving the browser's current session.
- Admin record tables become labelled cards when their own area is too narrow (`ResponsiveTables` measures it, not screen width); short cells stay on one line, keeping lists readable with the sidebar open.

- Invoices are derived from the order at read time; per-order edits are stored as `catalog_items(kind='invoices')` overrides and company details as site setting `invoice`, so the placed order is never changed and both hosting versions work without new tables. The catalog loader reads only real catalog kinds. Invoice email fires only on a transition into `confirmed`, via the self-hosted `send-invoice-email` SMTP function with an atomic once-per-confirmation receipt.
- Invoice logo and ordered custom company fields live in the existing invoice setting and shared renderer; cPanel notification HTML uses a presentation-only email-layout helper so routing, SMTP and independent receipts stay unchanged.

- Shop category filtering uses the shared browser-safe category tree helper and local ProductBrowser selection; expansion is independent so parent and descendant products filter in place without leaving Shop.
- Website forms all save to `contact_messages` and appear in Admin > Customer Inquiries; inquiry type is derived from the subject and follow-up status lives in `catalog_items(kind='inquiries')`, so both hosting versions work without new columns. Official email/WhatsApp and the floating WhatsApp button come only from the `contact` setting (Admin > Contact & Communication); cPanel emails every inquiry to that email after commit, and Telegram stays order-only.
- cPanel newsletter, review and return inserts notify the official owner email after commit through submission-mail; this covers other submitted forms without altering working order emails or their receipts.
- Admin login blocks and single-use recovery links reuse `submission_limits` keys (`admin-login-block:<ip>`, `admin-recovery-used:<nonce>`) and HMAC links signed with the service key; recovery mail goes to the Contact `email` through the self-hosted `send-admin-recovery-email` SMTP function, so both hosting versions work without schema changes.

- Original `/assets/*` paths listed in imported media are redirected in `src/server.ts` to their same-origin hosted copies; archived bundles still request them (price symbol font, page photos) and cross-origin fonts would fail.
- The cPanel export registers uploaded catalog pictures in `storage_objects` and `build.mjs` copies them from `UPLOADS_SRC`, because the self-hosted file store only serves files that have both a row and a file; self-hosted privacy and framing text is patched in `build.mjs` to describe the own server only.

- Homepage product/category autoplay covers featured tracks, home category strips and Top Categories sub-tracks through a browser add-on using existing home_products timing; current hover/focus-visible and pointer state pause movement without latching after clicks.
- Mobile Shop filters remain mounted inside ProductBrowser and slide off-canvas below 768px; this preserves filter state and brand-logo enhancement while desktop stays inline.
- Category directory banners read optional `page_heading` and existing `description` from category JSON; the shared archived page wrapper scopes banners to directories so other shopping pages and both hosting versions remain unchanged.
- Homepage hero slides use validated `hero_slider` settings and an archived React factory; render images only in both SSR and browser, preserving dormant copy/color keys for compatibility. Image links fall back to legacy button links; generated defaults remain bundled asset pointers for both hosting versions.
- Memoize admin navigation/content boundaries and batch relevant table mutations per frame so toolbar typing and unrelated DOM updates do not rescan every record; keep polling, invalidation and server access checks intact.
- Hero images use a natural-height grid and decode before activation; all storefront documents load scoped hero styles/config so client navigation Home cannot stack images.
- Storefront prices use the one archived formatter in `public/assets/category-tree-*.js`, patched to always show two decimals; product-page sample reviews come from the `storefront-demo-reviews` add-on (deterministic, labelled "Sample review", hidden once a product has approved reviews) so no fake rows enter `product_reviews` and both hosting versions behave the same.
- Product variations live in each product's `variations` JSON (`{id, sku, regular_price, price, stock, attributes[], image_url, enabled, manage_stock, stock_qty}`; legacy shapes still read by `src/lib/product-variations.ts`), with `product_type`, `product_attributes` and `default_attributes` on the product; `product_type: simple` keeps variations stored but unsold. Cart lines `product::variation` are priced on the server; the archived cart resolves them via `__cmCartLine` appended to `public/assets/index-*.js`; tracked quantities drop after an order (`variation-stock.server.ts`) and public reads never expose `stock_qty`. No schema change, so both hosting versions match.
- Global attributes are the site setting `product_attributes` saved under the products permission; products store attribute values by name, so renaming or deleting a global value never changes existing products Optional `label`/`description` are additive; shared admin UI in `attribute-tools.tsx`.
- Product descriptions are HTML from the TipTap editor, cleaned on every product write by `sanitizeProductContent` (xss allowlist); `spec_rows` is the numbered specification list and regenerates the legacy `specifications` text. The archived product bundle renders both through appended `__cmRich` (re-cleans in the browser) and `__cmSpecs`; typography is `public/storefront-product-content.css`. Admin rich editors must not sit inside a `<label>` (`Field`), which steals their clicks.
- Product add/edit is a full page (`/admin/products?edit=<id|new>`) with all sections mounted and a fixed save bar; variation attributes come only from the Attributes page (legacy per-product ones stay read-only).
- `/uploads/*` accepts `?w=200|400|700` for resized catalog images (falls back to the original); the storefront performance add-on gives uploaded product images that srcset so listings never download full-size photos.
- Notification settings (Telegram bot token/chat ID, SMTP, alert switches, business email) live in `catalog_items(kind='private_settings', id='notifications')`, read only by server code and returned masked; blank fields fall back to the existing env/connection config so current alerts never break. cPanel `mail.js` reads the same row; Cloud cannot send SMTP, so the email test answers only on cPanel.
- Admin-set customer passwords go through the auth admin API (hashed there), are verified with a throwaway sign-in, then `revoke_user_sessions` signs the customer out everywhere (cPanel rpc revokes refresh tokens); admin accounts are excluded.
