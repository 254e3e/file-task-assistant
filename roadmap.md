# Current request — speed optimisation and final cPanel ZIP
- [x] Measure the live site (Lighthouse) and find the causes on phones.
- [x] One product-list download instead of two on cPanel; unchanged lists answer 304.
- [x] No unused full-size picture downloads (hero phone photo, old yacht banner, category tiles, logo).
- [x] One add-on stylesheet instead of seventeen; Roboto hosted with the site.
- [x] Remove forced layouts and slider re-renders that blocked phones.
- [x] Versioned chunk folder so an update never mixes old and new scripts.
- [ ] Build the package, run it locally, compare before/after, test pages on phone/tablet/desktop.
- [ ] Save the ZIP and the before/after report.
- [ ] Real PageSpeed score on the live hosting can only be measured after the owner installs the ZIP.

# Current request — stock quantity badge, smooth gallery, faster product images
- [x] Product page badge shows the tracked quantity ("12 In Stock"); untracked keeps "In Stock"; zero shows "Out of Stock". Checked on desktop and phone with simulated quantities (no product in this database has tracking on).
- [x] Gallery: swipe/drag on the main photo, direction-aware slide, chosen thumbnail glides into view, arrow keys; gallery box size unchanged.
- [x] Gallery photos no longer download the full originals as well (about 2.0 MB -> 0.66 MB desktop, 1.6 MB -> 0.3 MB phone on the test product).
- [ ] Quantity after a real admin edit and a real order on the cPanel MySQL site needs checking on the hosting itself.
- [x] cPanel v52 ZIP built and saved.

# Current request — admin security and independent OTP recovery
- [x] Persistent Device Access protection switch (default ON), server gates and Super Admin authorization; existing device/history rows preserved.
- [x] Separate username/password OTP recovery; original account identity retained, hashed OTP, five-minute expiry, sixty-second cooldown, five wrong attempts, session/operation binding, one-time verification.
- [x] cPanel SMTP adapter, transactional password/username updates, refresh revocation and admin access/refresh-grace checks; customer OTP unchanged.
- [x] Preview recovery simulations, wrong code, confirmation mismatch, both success screens and Back to Login checked in Chromium.
- [x] Temporary test administrator checked switch OFF, reload persistence, ON restoration and unsigned visitor denial; temporary access/config removed.
- [x] 409 application tests and 29 Node security/customer/isolation tests passed; build-errors reports build OK.
- [ ] Real cPanel MySQL credential updates, old/new login, SMTP delivery and revoked browser sessions require hosting/mailbox access; unit checks are not live integration proof.
- [ ] Final cPanel ZIP waits on owner preview inspection and approval; no ZIP prepared for this request.

# Current request — standalone text test
- [x] Greet the owner’s separate “hi” message; it adds no new task.
- [x] Create public read-only site text storage with the `text_edit_test` value.
- [x] Load and render that value on `/text-edit-test`, with no homepage link; verified in Chromium with no browser errors.

# Current request — complete storefront bug-fix implementation
- [x] Set the default UAE free-delivery threshold to AED 500; AED 300/499 charge AED 35 and AED 500/750 are free.
- [x] Expose shipping method availability, fees and threshold controls in Admin > Shipping & Tax; checkout and incomplete-checkout pricing enforce availability.
- [x] Preserve new-order pricing snapshots; changing delivery settings only affects new orders.
- [x] Full automated suite: 407 tests passed; production build completed.
- [ ] Live host, real customer accounts, SMTP/Telegram delivery and real customer-submitted order flows were not exercised in this sandbox.

# Current request — customer registration
- [x] cPanel registration code: immediate activation, no session, duplicate/private-order rules tested; success/Back to Login verified in browser with a simulated cPanel reply.
- [x] Informational welcome SMTP after commit with private receipts and safe retries; failure handling tested.
- [ ] Real cPanel signup/login/email delivery remain unverified; require a local hosting copy or owner's hosting/mailbox access.
- [ ] Cloud immediate activation is blocked: migration tool snapshot collision prevents historical guest-order protection; existing Cloud registration must remain unchanged.
- [ ] Cloud welcome email waits for owner domain setup; real cPanel SMTP delivery needs hosting/mailbox access.

# Current work — December 14
- [x] Watermark controls also under Store settings → Watermark Settings (Store Settings "Watermark" tab).
- [x] cPanel draws the watermark live with the current settings, so Admin changes show on the website within seconds (tested on a local cPanel copy).
- [x] cPanel v50 ZIP built; admin Watermark tab save changed live photos on a local cPanel copy.
- [ ] Lovable preview still re-draws photos in the admin's browser after a change (no image tool on that host).
- [x] Watermark easy to find (Products & catalog) and auto-processing whenever an admin is open; cPanel listing sizes drawn in the browser because the host cannot resize.
- [x] Collection slider light strips filled with navy, picture at the edge; phone width overflow fixed.
- [x] Admin sidebar bottom room so System & access is fully visible.
- [x] Accessibility: search combobox role, header button names, category alt text, 24px slider dots. Owner chose to keep the current orange.
- [x] cPanel notifications no longer wait for the checkout reply; shorter retry gaps. Real mailbox timing unverified.
- [ ] cPanel v45 build + local smoke test — stopped by the owner; rebuild when asked.
- [ ] Mobile 90+ on live not verified; needs v45 installed and the owner's PageSpeed run.

# Earlier work — December 13
- [x] Six supplied collection posters rebranded (official logo, products unchanged), category names/descriptions/View All Collection links, phone/tablet/desktop checked, Admin one-click preset for cPanel.
- [x] Owner confirmed six collection pictures is the full set.
- [x] Leftover "Genuine Marine" wording on the homepage heading and in page titles after in-app navigation replaced with Captain Marine.
- [ ] cPanel v44 ZIP build — stopped by the owner; rebuild when asked.
- [x] cPanel v43 ZIP built (catalog-only data, watermark filter), integrity/private-data scan, local MySQL smoke run (home/shop/checkout/admin, 725 products, resized images).
- [ ] Owner installs v43 on cPanel and presses Save changes on Watermark Filter; waits on hosting/admin access.
- [x] Global Watermark Filter percentage (5–100%), automatic save-and-apply and darker 48% default; authenticated admin save verified, 387 tests pass, review clean.
- [ ] The owner stopped the 1,595-image 48% browser processing run; do not restart without a request. Completion remains unverified.
- [x] Editable header/mobile menus, ordered links, safe save validation and category/brand dropdowns.
- [x] Slightly darker default watermark; existing automatic product switch and private originals preserved.
- [x] Intent route-code preparation, remove forced minimum pending delay, parallel stock/review reads; no commerce cache extension.
- [x] 385 tests and desktop/mobile menu + shop/product/cart/empty-checkout checks; compiler build OK.
- [x] cPanel v42 ZIP integrity/private-data/dependency inspection and Bengali baseline report completed.
- [ ] Mobile/desktop 90+ and full before/after hosting assessment not achieved; imported hydration warning remains.

# Other outstanding work
- [ ] Real SMTP/Telegram and confirmed invoice delivery verification requires hosting/mailbox access.
- [ ] Historical customer/order import requires owner's private exports; never include them in shareable ZIPs.
- [ ] Search indexing/icon refresh requires deployment and search recrawl.

- [x] v54 speed package built and measured (home mobile 57–60 → 82–86, desktop 98); report V54_SPEED_REPORT_BN.md. Open: owner installs on cPanel and measures real PageSpeed; product/category mobile ~78–79; React #418 hydration warning (pre-existing).
