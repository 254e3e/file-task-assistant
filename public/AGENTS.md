- Footer social icons (badge items named/imaged Instagram, TikTok, YouTube, LinkedIn, Facebook) fall back to the Contact setting links and show unlinked without an https link. Footer icon groups stay the stored ordered `badge_groups` (0 social, 1 payments, 2 shipping) edited on separate admin tabs; items with `enabled:false` and images that fail to load are not shown.
- Related Products / Anchor Setup sliders use own `slider_settings` keys (`show`, `limit`, timing inherits `other_rails`); homepage main-category slider orders by category `home_order`, leaving `sort_order` alone.
- Search (`CaptainMarineSearch.matches`, also used by Shop) matches SKUs/variation SKUs ignoring dashes and multi-word queries in any order.
- Listing brand/category dropdowns share memoized ancestor counts and React factories using the archived runtime/Button; category selection and branch expansion stay independent to preserve descendant filtering without duplicate React copies.
- Product and brand-logo motion lives only in `storefront-motion.css/js`: transform/opacity/filter, off for reduced motion, cards already on the first screen are never hidden, entry animations use `backwards` fill so existing hover transforms keep working.
- Drawer page links in the archived `SiteChrome` take their active state from `CaptainMarineHostedPath`, because Quote, Service and Brands render on the About Us document and the router believes it is on /about-us.
- Storefront hover backgrounds that mark a choice (drawer page links) apply only to real mouse pointers (`hover: none` reset in `storefront-motion.css`), because phones keep hover on the tapped spot and it looks like a selection.
- Shipping & Delivery (/shipping-delivery) renders from `shipping.js` on the About Us document like Quote/Service; `resolveChrome` inserts its footer link after WhatsApp when saved settings lack it, and chrome add-on runs even without saved settings. Thank You page invoice title becomes PROFORMA INVOICE in `invoice-download` only (account order views and emails unchanged).
- Directory banners and About hero visibility are scoped in storefront-document-refresh.css; marine watermarks never change category tile images, and transitions affect opacity only.
- Product title sync compares whitespace-collapsed titles; raw comparison loops forever on double-spaced titles.
- Anchor Setup View All uses `/shop?anchor_setup=<source product ID>` and the shared complete selection, never a fixed Anchors category or the slider limit; ordinary category links remain unchanged.

- Shop listing URLs are the source of truth via shop-filter-state.js (all filters, pagination, collection context); never restore hidden session-only filters.
- Checkout auto-selects a valid method only when its effective country changes, preserving later manual choice.

- Archived storefront links preload route code on intent and do not impose a minimum pending delay; never cache checkout/customer data to speed navigation.
- Product gallery motion lives in `public/storefront-gallery.js/.css` (swipe/drag, direction via `data-cm-dir`, thumbnail reveal) and presses the archived prev/next buttons; the archived bundle's `cmImg` gives gallery images their srcset at render, because adding it afterwards downloaded every original photo as well.
