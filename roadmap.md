## Current request — Dec 13 / watermark + speed brief
- [x] Watermark system: official logo, staggered small logos like the reference, light/dark halo, global settings page with preview and batch progress, per-product switch (ON default), originals kept private, no stacking, backups use originals.
- [ ] Owner must open Admin > Product Image Watermark and press Process images (runs in the browser; ~1,595 product photos plus listing copies).
- [x] Speed (measured live with Lighthouse; PageSpeed API quota exhausted): before mobile home 33 / shop 67, desktop 95 / 96. Fixed cPanel full-size listing images (sharp resize + disk cache), hero mobile sizes and lazy far slides, small blurred backdrop, font preconnect. After-scores need the v41 install.
- [ ] Remaining speed limits: archived main script (~4s CPU on throttled mobile), Google Fonts stylesheet, large brand-logo PNGs.
- [ ] cPanel v41 package with the watermark system.

## Current request — Dec 12 / v39
- [x] Shareable shop filters, reload and Back/Forward.
- [x] Automatic admin new-order notification and list refresh on both hosts.
- [x] Reduce large-image upload payload without changing permissions.
- [x] Modern maintenance page with animated website repair crew.
- [x] Select international shipping automatically for non-UAE destinations, preserving manual choice.
- [x] Tests: 368 passed; browser filters/reload/Back, shipping/manual separate-address, simulated admin alert, maintenance phone/desktop; v39 ZIP 6960 entries/integrity/no private records.
- [ ] Actual cPanel installation requires owner hosting access.

- [x] Dec 11 prompt 209: Settings Maintenance toggle and editable visitor page; fresh single-row request gate, uncached 503, staff/assets/callbacks preserved. On/save/reload/off checked as temporary admin, desktop/mobile and current product restored; 353 tests pass. cPanel v33 packaging tracked below.
- [x] Dec 11 prompt 209: cPanel v33 ZIP verified: 6935 entries, 1649 pictures, latest compiled/source Maintenance, server dependencies, catalog-only data and archive integrity passed.
- [ ] Dec 11 prompt 209: actual cPanel installation and switch verification require owner hosting access.
- [x] Dec 11 v32: redesign editable price request form; all customer fields except comments required.
- [x] Dec 11 v32: real catalog collection artwork and full category links.
- [x] Dec 11 v32: shared related/anchor full lists and checked admin selections; automatic price ceiling and filter checks.
- [x] Dec 11 v32: evidence-based performance improvements, verification and cPanel ZIP.
- [x] Dec 11 prompt 208: Anchor Setup View All uses the full shared selection, not a fixed Anchors category or slider limit. Verified all 84 light accessories across four pages, all seven Bruce Anchor accessories, mobile filters/refresh and manual selection; ordinary Shop unchanged. 38 focused tests and independent review passed. cPanel v31 packaging tracked below.
- [x] Dec 11 prompt 208: cPanel v31 ZIP built with previous catalog-only snapshot and 1,649 product pictures; final modules, archive integrity, server dependencies and absence of customer data/credentials inspected.
- [ ] Dec 11 prompt 208: real cPanel installation verification requires owner hosting access.
- [x] Dec 10: marine directory watermark and About poster hidden; opacity-only transitions. Genuine dynamic Thank You proforma with distinct billing/shipping names, payment status and native A4 multi-page PDF; desktop/mobile safe intercepted checkout verified, 45 items/5 PDF pages visually checked without clipping, image included, pending preserved; 310 app tests pass. Catalog-only cPanel v28 built; final browser bundle copied after name fix. No checkout, email, My Account or database changes. Existing archived React #418 remains; actual cPanel install requires owner hosting access.
- [x] Dec 9 bug-fix brief + note (v26): menu no longer highlights About Us on Get A Quote / Service / Brands (correct page highlighted, checked on phone and desktop); product photos and brand logos load with a shimmer and sharpen in, products and brand tiles rise in on scroll, hover sweep/float on products and logos; Shop by Category / Shop by Brand menus open with a smooth drop and staggered items; 307 tests pass.
- [x] Dec 9 final master brief (v25): full-captain square icons in every size, one icon list on store/admin/login/404 pages; top bar rendered final by the server (no shift at 390/768/1280); homepage featured-slider room reserved (layout shift 0.14→0.02 desktop, 0.09→0.01 tablet); opacity-only page fade; category filter selection/change/chips/search/Show results and Request Price re-verified on phone and desktop; SEO titles/canonical/schema checked; 306 tests pass.
- [ ] Dec 9 final brief: Google's cached icon updates only after deploy + Search Console re-crawl; archived React #418 warning remains; real cPanel install/email/Telegram need owner access.
- [x] Dec 9 prompt 197: fixed category selected/hover labels and arrows, searched/subcategory/All states; 390/780/1280px real category selection and product/Back restored Electrical; brand selection and request dialog open/close checked; 60 page/viewport checks without horizontal overflow or blank pages; 303 app + 6 filter + 29 cPanel tests pass without test teardown errors. cPanel v24 preparation below; no data, permissions or settled orders changed.
- [x] Dec 9 prompt 197: cPanel v24 built and inspected (6882 entries, archive integrity OK, 1649 uploaded images + 618 CDN bitmap images decoded; 621 CDN files total; no customer rows/credentials; bundled server dependencies retained).
- [ ] Dec 9 prompt 197: actual installation, signed-in admin and real SMTP/Telegram verification require owner access. Archived #418 remains; localhost asset proxy serves some thumbnails as base64 text, while external hosted files and packaged CDN images decode correctly.
- [x] Dec 9 prompt 195: matching searchable brand/category dropdowns, request form/product summary/confirmation, document bootstrap brands/counts and async-entry race fix; 4 widths verified, actual request save/read-back/close and category Back restore verified; 303 app + 6 filter tests pass. Sanitized v23 source ZIP prepared; existing archived #418 and actual hosting/mail verification remain.
- [x] Dec 9: request-price popup, zero/explicit mode, server checkout refusal; messages-authorized price inbox; cPanel independent owner/customer receipt-protected emails; Telegram route; branded emails; generation price; shipping banner all pages; brand full-document click. Real form submit/read/status persisted and product save/reopen/public popup verified as test staff, test rows removed; 299 app + 29 cPanel tests pass; 17 public page types checked at 390/768/1280px.
- [x] Dec 9: v21 catalog-only ZIP built, 6861 entries/integrity/safety inspected, 1649 uploaded images + 621 CDN files, no customer records or credentials; guide included.
- [ ] Dec 9: actual cPanel install, SMTP inbox and Telegram delivery require owner hosting access. Existing archived hydration warnings remain.
- [x] 10-part revision brief (Dec 8): footer split into Social media / Payment methods / Shipping & delivery tabs with show/hide per icon, ready-icon picker and broken-logo hiding; every page's product data ~4.9MB→1.2MB and documents ~690→240KB, Shop brand-filter logos 11MB→1.6MB; SKU/variation-SKU/multi-word search in header and Shop; long short introductions get Read more; 25 products cleaned of pasted chat code (backup in selfhost/imports); Related Products and Anchor Setup sliders with own show/count/timing; Mother Category slider add/order in Homepage Display; team-member password reset for Super Admin, customer reset confirms email; recovery reset ends old sessions; cPanel pooled SMTP + safe retry. 290 app + 27 cPanel tests pass; storefront verified in browser.
- [ ] Revision brief: signed-in admin screens (footer tabs, slider settings, Homepage Display ordering, password reset) not clicked through in a browser — admin device approval blocks the test account; owner should try them.
- [ ] Revision brief: build cPanel v20 ZIP (needs catalog export + uploads download) and real cPanel SMTP/MySQL check; database indexes for admin lists skipped (migration tool blocked by a migration-history conflict; tables are small).
- [x] Prompt 189: included 126 catalog-referenced assets (621 CDN files total), legacy local aliases, failed-logo retry guard and truthful unavailable-cart message; live-site patched browser and preview desktop/mobile variation-to-checkout verified, stable layout, 286 app + 25 package tests pass; v19 ZIP with safe update guide (never import data.sql into live site).
- [ ] Prompt 189: install v19 and verify actual cPanel/MySQL/order delivery; requires owner hosting access. Browser checks exercised patched live responses and preview, not an installed v19 server.
- [x] Prompt 187: featured switches override stale category filters; inactive controls hidden; memoized editor selection and deferred product search; live featured phone/desktop and signed-in admin read/search/typing verified; 279 app + 25 cPanel mail tests; v16 catalog-only ZIP integrity, 1649 uploads and active picture references checked.
- [x] Prompt 187: deep scan returned 7 findings (2 critical, 5 warnings); code-analysis coverage incomplete. Critical: coupon managers can give themselves free orders, order managers can mark their own orders paid. Warnings: checkout blocklist probing, arbitrary admin invite recipients, self-discount via product pricing, self-review approval, self-block removal. Findings remain active; no permission or historical-record changes made.
- [x] Final audit brief: staff self-dealing blocked (coupons/zero-price on staff orders, own payment status, own review approval, own block changes; Super Admin exempt), checkout rate limit, footer social icons always shown (link only when set). Invite stays Super-Admin-only by design.
- [ ] Prompt 187 (remaining): live cPanel install/MySQL/SMTP/Telegram need owner hosting access. v16 ZIP predates these findings and is not a security clearance.
- [x] Website Update brief (Dec 7): SKU uses title colour; 59 products without SKU got CM-00001…CM-00059 (existing SKUs untouched, no duplicates); all categories switched off for homepage/Top Categories (no product was featured) and the featured slider no longer falls back to best-rated; new Admin > Homepage Display (Top/Main categories, Products) with OFF toggles on the same fields, verified as temporary staff incl. reload and editor sync; gallery preloads all photos/thumbnail intent; footer TikTok/LinkedIn links, empty social icons hidden, shared hover. Social hover with real links not seen (no links set yet). cPanel not rebuilt.
- [x] Prompt 186: bold SKU, responsive Brand: logo (larger on desktop), shared colour picker/hex input on add/edit, Blue/Warm White swatches on existing products; signed-in custom hex create/save/reload/edit verified and test data removed. Phone/tablet/desktop logo, cart and Shop filters verified; document bootstrap reuse and batched image scans reduce redundant work. Existing archived hydration warning remains; cPanel package unchanged.
- [ ] Prompt 186: YouTube presentation awaits the user's identification or screenshot of the video area; both supplied images show the SKU/logo and no live catalog product has a video URL.
- [x] BD Web Solution final audit: fixed customer data in ZIPs (catalog-only export + build safety scan), admin device-gate header bypass, coupon limit race, stock return on cancel, clear stock/duplicate checkout errors, zod/dompurify advisories, self-host security headers, Lovable metadata; Bengali deployment, security audit and backup guides; 260 app + 25 self-host tests pass. Live cPanel deployment and real email/Telegram remain for the owner.
- [x] Prompt 177: registered the 56 imported attribute names (390 global terms including the existing attribute) and explicit variable settings on 214 products; all 697 original variation IDs/SKUs/regular prices preserved with 5% lower sale prices; all 678 imported products/options in stock. Gallery uses resized candidates, adjacent-image preload and 180ms slide motion; admin sample save/reopen, desktop/mobile gallery, and 24 Inch AED 128.25 cart verified; 37 tests pass. Temporary staff/device access removed; cPanel not deployed.
- [ ] Prompt 177: fresh comparison of every product against Ocean Mania remains blocked: Store API and website page both return HTTP 408; retained the previously source-audited prices/options rather than inventing changes.
- [x] Prompts 176/attributes brief: guided Attributes & Variations (prominent Add Attribute, cards with value count/type, display name + description, colour-swatch recommendation, comma-separated values with colour previews, confirm dialogs), product variation setup in 4 steps (select attributes, select values, summary + generate, searchable/filterable variation cards with bulk actions, bulk delete, default, upload-only images) and a refreshed admin sidebar. Verified as temporary staff on desktop/tablet/phone: create/edit/reorder values, inline value add, generate 4 variations, prices/image/stock/default saved and reopened, shop default selection and add-to-cart; test data removed. cPanel not deployed.
- [x] Prompt 173: all 678 product descriptions expanded from the original store text (intro + bold Key Features + Applications bullets, avg ~700 → ~3,000 characters); the 110 products with fewer than 6 specifications now have 6–12 rows taken only from facts in the source text. Backup of the previous text in selfhost/imports/catalog-backup-before-description-expand-2026-12-05.json. Verified product page description and specs at desktop and phone width. cPanel not deployed.
- [x] Prompt 160: WooCommerce-style product management — formatting editors for short/full descriptions (sanitized on save and in the browser), responsive description typography, numbered drag-and-drop specifications, Attributes & Variations admin page (global attributes/values with search, edit, reorder, swatch/button/dropdown display), Simple/Variable product type with Generate Variations (safe regenerate), per-variation image/regular/sale price/SKU/tracked stock/status/default, bulk edits; product page swatches, invalid-combination blocking, price/SKU/stock/image switching; cart/checkout now accept variation lines (fixed an earlier bug that blocked checkout). Verified in browser as temporary staff at phone/tablet/desktop and on the shop; 225 tests pass. Real order placement not exercised (server rules covered by tests); backorder status not offered; cPanel not deployed.
- [x] Prompt 159: all 678 in-scope products present (Fishing remains excluded); 19 roots/191 subcategories matched, 174 order updates, removed one empty nonreference AC category, corrected 34 stale/missing category lists. Verified 1597 own images decode; all titles/regular prices/5% sale prices and 697 options on 214 variable products checked. Fixed ten truncated comma-containing labels and three legacy variation rows (preserving cart IDs, source availability). Existing concise descriptions retained and checked for completeness/quantitative claims. Mobile/desktop category views and 1,200 lbs winch option -> AED 102.60 cart verified; 26 tests passed. Source has two zero-price products; archived hydration warning remains. Temporary admin permission removed; cPanel not deployed.
- [x] Prompt 157: variation system — audited all 678 imported products against the original (214 variable, 464 simple, all option lists/prices matched; fixed SIERRA hose SKUs). Product page option buttons with per-option price/SKU, required choice, variation cart lines priced on the server; admin Variations editor. Storefront verified in browser, 30 tests passed; admin editor not browser-checked (sign-in needed); cPanel not deployed.
- [x] Prompt 156: imported 121 exact-name-matched full 600×400 original brand logos as hosted pointers; all decoded and fit uncropped at 1440/507/390px, OXE Diesel opens its correct product, all 130 brand records unchanged except logo URLs and nine existing logos preserved. Fourteen brand-selection tests passed; cPanel not deployed.
- [x] Prompt 140: imported 85 Marine Lighting products into all 12 existing subcategories via signed-in admin Add restore; 238 original images checked, five brands added, 105 variation records/prices retained in specifications/JSON (selection UI remains unsupported). Verified 5% discounts, unchanged 97 prior catalog rows, admin/public tablet/phone read-back and three rule tests; temporary access removed. Backup kept privately. Live cPanel requires the owner's deployment.
- [x] Prompt 109: mobile images now touch the shipping bar with no top gap; mobile frame increased 12px without cropping. All four slides/dots and Shop-to-Home verified at 320/390px, desktop/tablet preserved at 869/1280px; four regression tests and build passed. Live cPanel unchanged.
- [x] Prompt 108: existing editable shipping message appears above mobile hero; arrows reduced to 30px, category gap tightened, newsletter consent fixed at 16px with readable text. Verified 320/390/869/1280px, checkbox toggling, dots/arrows and Shop-to-Home; four slider tests and build passed. Desktop preserved; live cPanel unchanged.
- [x] Prompt 107: mobile top-category circles reduced to 112px; hero frame increased 16px through spacing without cropping images; outlined dots and accented active pill. Verified all dots and Shop-to-Home at 390/869/1280px, tablet/desktop sizes preserved; four regression tests passed. Live cPanel unchanged.
- [x] Prompt 106: reproduced Shop-to-Home missing styles/stacked images; all storefront documents now load shared scoped hero styles/config. Thirteen source pages checked at 390/869px (Shop, Categories, category, product, About, Contact, Cart, Wishlist, Compare, Quote, Warranty, Brands, Privacy), plus Back/Forward and working arrows; four regression tests passed. Saved data/admin settings unchanged; live cPanel not deployed.
- [x] Prompt 105: mobile arrows returned to image sides at 36px, frame height increased 12px through vertical spacing without image distortion; all slides/arrows/dots verified at 390/869/1280px, shared browser/SSR/cPanel build paths read, four regression tests passed. Tablet/desktop and saved data unchanged; live cPanel not deployed.
- [x] Improve only the existing hero slider: natural full-image sizing, subtle frame, arrows/dots and decode-safe transitions; all three uploaded slides verified at 390/768/1280px with unchanged frame height between slides, working links/arrows/dots/autoplay and reduced motion; four regression tests passed. Existing admin settings/images preserved; live cPanel unchanged.
- [x] Prompt 103: reorganized 31 existing admin links into eight focused dropdowns with current section open and permission-empty groups hidden; original names/icons/colors/routes/access preserved. Temporary staff phone/desktop dropdowns, active group, Products/Brands navigation and mobile auto-close verified; access tests/build passed; temporary access/activity removed. Live cPanel unchanged.
- [x] Prompt 102: entire uploaded desktop hero image fits without cropping/distortion on phone/tablet/PC using centered contain; frame size, controls, links and below-image dots preserved. All three existing slides verified at 390/768/1280px, including customer-uploaded steering artwork; build passed. Live cPanel unchanged.
- [x] Prompt 101: reduced slider side gaps, image height increased exactly 10px at 390/869/1280px, dots below image, higher-resolution yacht/helm assets replacing only default images. Arrows/dots/autoplay/image link and mobile fit verified; 19 tests/build passed. Existing archived hydration warning remains; live cPanel unchanged.
- [x] Apply prompts 99/100: white admin sidebar menus with existing names/routes/theme; memoized navigation/content and batched table scans; image-only linked slider with balanced height, side gaps and rounded controls. Temporary staff desktop/mobile navigation, collapse/auto-close and saved image-link public click/read-back verified; original links restored; 19 tests passed. Live cPanel unchanged.
- [x] Set hero to 780px with side arrows/category-style dots and unshaded image-only slides; temporary staff save/public display/restore verified at 1280, 869 and 390px, both homepage sliders advance with saved timing, 18 tests passed. Live cPanel unchanged.
- [x] Replace homepage banner with two generated-image slides and Hero Slider admin controls; temporary staff save/reload, text/colors/image/button links, autoplay, reduced-motion pause and phone/tablet/desktop fit verified; 16 tests passed. Existing imported hydration warning remains; live cPanel not updated.
- [x] Add category directory banners and editable headings/descriptions; phone/tablet/desktop fit and temporary staff save/reload/public read-back verified, original category text restored; five category tests passed. Live cPanel not updated.
- [x] Add phone Shop filter drawer with open/close controls; mobile category results, Escape/close/backdrop, no horizontal overflow and desktop sidebar verified; four category regression tests passed.
- [x] Add homepage product/category autoplay with admin timing controls and clearer Shop brand logos; temporary staff save/reload, desktop/mobile motion, two mobile columns, reduced-motion pause and brand filtering verified; test settings restored.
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
- [x] Fix post-save customer order SMTP confirmation, independent notifications and persistent duplicate protection; local checkout/SMTP and rollback tests passed, v5 ZIP and quick update prepared.
- [ ] Confirm customer confirmation reaches real Gmail inboxes on cPanel (requires the owner's deployment and mailbox).
- [x] Audit backend usage (tables, rules, functions, sign-in, uploads, images, Telegram).
- [x] MySQL schema + data export from current backend.
- [x] Self-hosted backend layer (data API, sign-in, uploads, functions) in `selfhost/backend`.
- [x] Build script: Node.js build, local images, direct Telegram, no Google button.
- [x] Local end-to-end test on MySQL (shop, checkout, account, admin, uploads).
- [x] Docs (cPanel guide, API, security, migration report) + ZIP in Files.
- [x] v2 fix: admin sign-in repair tool + checkout origin behind cPanel HTTPS proxy; new ZIP + Bengali update guide.
- [ ] Confirm v2 on the real cPanel server, real SMTP email and real Telegram token (waiting for the user to install it with their credentials).

## Homepage controls
- [x] Add Home Page Products admin controls for product sections, brands and collection slides.
- [x] Connect saved configuration to the imported homepage and test selections and signed-in saving.

## Website Pages editor
- [x] Organize page content into named sections with separate image/text views and contact/team tabs; signed-in saving and read-back verified on desktop/mobile.

## Header & Footer controls
- [x] Add dedicated admin controls connected to the existing storefront; signed-in saving, contact read-back, footer link navigation and desktop/mobile display verified; test edits restored.

## Product editor design
- [x] Group product form fields with section navigation and persistent save controls; both category selectors preserved, desktop/mobile navigation and signed-in save/read-back verified, test product removed.

## Quote and service forms
- [x] Repair storefront link navigation; both forms saved and read back in signed-in admin messages, private attachment download verified, desktop/mobile layouts and 12 focused tests passed.
- [ ] Verify owner email delivery (Cloud sender domain not configured; live cPanel access unavailable).

## Product Backup & Restore
- [x] Owner-only admin section: export ZIP (records + image files + checksums), import with preview, Add/Replace modes, conflict choices, resumable restore, history.
- [x] Export and Add-as-copies restore verified in preview; restored images display on the shop page; v6 cPanel package built.
- [ ] Replace mode verified only by rule tests (not run against the live catalog); cPanel run unverified (needs the owner's server).

## Admin experience
- [x] Recreate reference admin login with independently animated container ship, sunset ocean layers and orange dark form; desktop/mobile, remembered username, invalid login and reduced-motion verified; authentication and dashboard preserved.
- [x] Continuous lightweight ship video, accessible login controls and responsive layout without changing authentication.
- [x] Improve section navigation: intent code preloading, shared short-lived query reuse, client-side header/page links, real skeletons and reduced-motion-aware transitions.
- [x] Verify all 28 authenticated menus, refresh, incorrect login, video loop, mobile navigation, product/order dialogs, backup screen and delayed responses; 20 regression tests passed.
- [ ] Verify successful username/password sign-in with the owner's credentials and run on live cPanel (no credentials or cPanel access; authenticated checks used a temporary managed session).

## Admin menu and chart polish
- [x] Smooth sidebar hover/press/focus feedback and refine sales/status charts without changing data or access; signed-in navigation, sales tooltip, status selection, mobile layout and reduced motion verified; six login/access tests passed.

## Login visual correction
- [x] Remove login video, use static maritime imagery and simplify form decoration; images, full-form fit, absence of video and password visibility verified at four desktop/mobile sizes; six existing access/login tests passed.
- [x] Replace synthetic image-layer motion with real maritime footage and refine the login form; verified at 1440×900, 869×481, 768×1024, 390×844 and 320×640, plus password visibility, remembered username and reduced motion; six existing access/login tests passed, authentication unchanged.

## Invoices
- [x] Professional invoice with company name, address, WhatsApp and email (editable company details); verified desktop/phone.
- [x] Email the invoice automatically when an order is confirmed — built for cPanel SMTP (once-per-confirmation, 11 tests pass).
- [ ] Live delivery on cPanel not checked (no cPanel access); Lovable preview has no email sender, so it records "not set up".
- [x] Admin Invoices section: list, view, edit invoice fields, print, resend; edit/save verified.
- [x] Order details open as a centred popup with a distinctive design; verified desktop/phone.

## Shop category filters and homepage spacing
- [x] Keep category selection on Shop, show main categories with expandable subcategories; main/child selection and All verified with live products, four rule tests passed.
- [x] Separate homepage product tabs from service tiles; 24–28px gap and no horizontal overflow verified at 320, 390, 869 and 1440px. Existing imported hydration warnings remain outside this change.

## Admin login simplification
- [x] Remove footer admin link and centre image-free orange/white login, without forgot password; form fit and visibility verified at five viewports.
- [x] Add settings password visibility and verify-after-update logic; both signed-in eye controls and five focused tests passed. Temporary admin access removed.
- [ ] Verify live password save/new sign-in: test account password initialization returned Internal Server Error; cPanel access unavailable.

## Contact & communication
- [x] Official email info@captainmarineuae.com and WhatsApp +971555538760 everywhere (5 pages checked desktop/phone; no old addresses).
- [x] Floating WhatsApp button + popup, admin on/off and editable text (verified live).
- [x] Admin "Contact & Communication Settings" (email, WhatsApp, popup, greeting, Telegram status).
- [x] Admin "Customer Inquiries": list, details, type/status filters, search, New/In Progress/Completed, delete (verified with real contact + quote submissions).
- [x] cPanel emails every form submission to the official email (tests pass).
- [ ] Real email delivery to info@captainmarineuae.com not verified: needs cPanel upload + SMTP; Lovable preview has no email sender.

## Final cPanel delivery
- [x] Downloaded ZIP restores all 45 removed products to original categories; ID/SKU/price and all stock verified in isolated MySQL, extra product removal checked; orders/users untouched.
- [x] Audit forms/order email paths: Contact, Quote + attachment, Service/Warranty UI submissions; newsletter, signed-in reviews/returns, checkout, confirmed invoice and auth mail endpoints accepted by local SMTP; 44 app and 18 mail tests passed.
- [ ] Real mailbox delivery and installation on cPanel (blocked: no cPanel/SMTP access; preview sender not configured).
- [x] v7 cPanel ZIP built; 229 media files downloaded, 2159 archive entries/integrity/no secrets checked; final package username login and backup screen verified at 780px/390px; safe update guide and test report included.

## Category directory refinement
- [x] Reduce main category card/image sizes and refine grid spacing; desktop, tablet and phone checked.
- [x] Replace subcategory-count badges with total products across category descendants; all 20 live totals matched the catalog and nine focused tests passed.

## Email presentation and invoice customization
- [x] Style cPanel order, inquiry, submission and account emails without changing delivery or receipts; 18 mail regression tests passed and mobile samples checked.
- [x] Add invoice logo and ordered custom company fields to the existing invoice settings editor; nine invoice tests passed.
- [x] Verify invoice field/position save and reload, mobile fit, and products-only ZIP download/re-upload matching all 45 products to existing categories; 15 backup rule tests passed, live catalog unchanged and test settings/access removed.
- [ ] Verify updated emails on live cPanel (blocked: no cPanel or SMTP access).

## CSV controls and homepage brands
- [x] Remove product CSV import and stock CSV import controls only; preserve exports and ZIP backup.
- [x] Add saved homepage visibility switch to brand add/edit; keep every brand on View All Brands and consolidate homepage brand editing into Brands.
- [x] Verify checked save/reload and homepage display, unchecked homepage exclusion and All Brands display, mobile dialog and absent CSV inputs; nine rule tests passed, temporary brand/access removed.

## Product bulk actions and Trash
- [x] Add selection, page/filter-wide selection and bulk Trash actions to Products.
- [x] Add Trash list with bulk restore and permanent deletion; preserve original brand/category/subcategory on restore.
- [x] Verify two real test products through bulk Trash, Restore, original category/brand read-back and permanent-delete confirmation/reload; public catalog exclusion, mobile controls and 21 focused tests passed, test products/access removed.
- [ ] Verify on live cPanel (blocked: no deployment access).

## Admin login security
- [x] Forgot password / Forgot username on admin login, emailed to the official company email; link sets a new one and the old stops working; verified with a test admin.
- [x] Block a device for 24 hours after 3 wrong admin passwords; unblock list in Admin Accounts; verified.
- [ ] Recovery email delivery verified only on cPanel SMTP (preview has no email sender; live cPanel not accessible).

## Prompt 181
- [x] Removed coloured short-description box; shortened all 678 product intros to at most 50 words plus up to 3 concise factual bullets. All 678 focus keywords appear in meta descriptions; 863 page/category/product SEO entries filled. Prices, stock and variations unchanged; prior text backed up.
- [x] Dropdown attribute selection; footer icon section selector moves an icon between groups (signed-in draft verified; saved original footer preserved).
- [x] Brand/category bulk Trash and restore; product brand/category filters. Two test brands and category parent/child Trash/restore verified through admin; original associations preserved; test data/access removed.
- [x] Added five missing logos from the supplied reference screenshot (original downloads failed); linked product brand logo opens its brand's products. Logo decoding and zero horizontal overflow verified at 390/768/1280px.
- [x] Image processing capped at 320px for logos; existing responsive product images/preload retained. 252 tests passed, preview build OK. Real visitor speed readings unavailable (0 readings in last seven days); existing archived React hydration warning remains tracked above. cPanel deployment and real checkout/email delivery not verified (no hosting access).

## Dec 9 complete optimization
- [x] Replace public/admin icons with official logo, including ICO/Apple/application icons; verified served head. Hosting badge removal refused (requires eligible plan/editor permission).
- [x] Improve existing SEO/crawlability without URL or factual catalog changes; query pagination validation, request-price schema safety, live-head preservation and hidden sitemap exclusion.
- [x] Compact searchable multi-brand dropdown; indexed/memoized counts and initial options; selection survives product/Back.
- [x] Premium request-price presentation; removed content translation/blur/spinner/extra scroll resets; 51 viewport/page checks have no overflow. Existing archived React #418 warning remains (HTML/render mismatch), not hidden.
- [x] 303 app + 6 category/brand + 29 cPanel mail tests passed. Complete sanitized development source ZIP v22 (4276 entries, integrity checked, catalog-only snapshot/uploads, no credentials/customer exports) prepared; not a prebuilt cPanel installer or warning-free production certification.
