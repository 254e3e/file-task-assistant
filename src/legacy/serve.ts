import { headerNavigationMarkup } from '@/lib/header-navigation';
// Serves the original Captain Marine site exactly as built (saved page HTML + catalog data).
import pages from "./pages.json";
import { websitePages, privacyDisclosure, type PageKey } from "@/lib/page-content";
import { loadCatalog, setting } from "@/lib/catalog-store";
import { imageAssets, imageSourceSet, uploadedImageSourceSet, escapeHtml, storefrontSecurityHeaders } from '@/lib/storefront-performance';
import { applySeo } from '@/lib/seo';
import { catalogWildcardMatch } from '@/lib/catalog-filter';
import { resolveBusinessContact } from '@/lib/business-contact';
import { crawlableCatalog } from '@/lib/crawlable-catalog';
import { defaultHeroSlider, heroSliderSchema } from '@/lib/hero-slider';
import { topbarHtml, topbarInnerHtml } from '@/lib/storefront-topbar';
import { withBrandIcons } from '@/lib/brand-icons';
import { resolveChrome } from '../../public/storefront-chrome-config.js';
import { heroSliderMarkup } from '@/lib/hero-slider-markup';
import { catalogPriceCeiling } from '@/lib/catalog-selections';
import { collectionPosters } from '@/lib/collection-posters';
import { variationGallery } from '@/lib/product-variations';
import { reservedTopSliders } from '@/lib/home-products';
import { readWatermarkSettings, watermarkVersion } from '@/lib/watermark';
import { publicStockQuantity } from '@/lib/stock-display';
import { bundleStylesheetLinks } from '@/lib/storefront-css-bundle';
// Three tiny add-ons must run before the archived app starts; inside the document they no longer hold the first paint for three extra requests.
import inquiryNavigationScript from '../../public/storefront-inquiry-navigation.js?raw';
import sliderSettingsScript from '../../public/slider-settings.js?raw';
import managementScript from '../../public/storefront-management.js?raw';
import homeReserveCss from '../../public/storefront-home-reserve.css?raw';
const inlineScript = (code: string) => `<script>${code.replace(/<\/script/gi, '<\\/script')}</script>`;
import { heroSrcSet, HERO_MOBILE_SIZES } from '../../public/hero-slider-config.js';

const PAGES = pages as Record<string, string>;
// Bump when any public/storefront-*, quote.* or service.* add-on changes so browsers drop stale copies.
const ADDON_VERSION = "20261217-audit-v59";

export const PATH_ALIASES: Record<string, string> = { "/category/electronics-navigation": "/category/navigation", "/contact-us": "/contact" };

export async function servePage(pathname: string, search = new URLSearchParams()): Promise<Response> {
  const db = await loadCatalog();
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, "") : "/";
  const isQuote = clean === "/get-a-quote";
  const isService = clean === "/service-warranty";
  const isBrands = clean === "/brands";
  const isShipping = clean === "/shipping-delivery";
  const catSlug = clean.startsWith("/category/") ? clean.slice(10) : "";
  // Old/alternate addresses still linked from saved pages (e.g. About Us) go to the real page instead of a 404.
  const aliasTarget = PATH_ALIASES[clean];
  if (aliasTarget && !db.categories.some((c: any) => `/category/${c.slug}` === clean)) return new Response(null, { status: 301, headers: { Location: aliasTarget + (search.toString() ? `?${search}` : '') } });
  const isExtraCategory = !!catSlug && !PAGES[clean] && db.categories.some((c: any) => c.slug === catSlug);
  const prodSlug = clean.startsWith("/product/") ? clean.slice(9) : "";
  if (prodSlug && !db.products.some(p=>p['slug']===prodSlug)) {
    const renamed=db.products.find(p=>(p['previous_slugs']??[]).includes(prodSlug));
    if(renamed) return new Response(null,{status:301,headers:{Location:`/product/${renamed['slug']}`}});
    // Old addresses with ″ or ² (any percent-encoding case) still reach the product's current page.
    const norm=(v:unknown)=>{ try { return decodeURIComponent(String(v)).toLowerCase(); } catch { return String(v).toLowerCase(); } };
    const want=norm(prodSlug);
    const loose=db.products.find(p=>!p['_deleted'] && (norm(p['slug'])===want || (p['previous_slugs']??[]).some((x:unknown)=>norm(x)===want)));
    if(loose) return new Response(null,{status:301,headers:{Location:`/product/${loose['slug']}`}});
  }
  const isExtraProduct = !!prodSlug && !PAGES[clean] && db.products.some((p: any) => p.slug === prodSlug);
  let html = isExtraProduct ? PAGES["/product/anchor"] : isQuote || isService || isBrands || isShipping ? PAGES["/about-us"] : isExtraCategory ? PAGES["/category/lighting"] : PAGES[clean];
  if (html) {
    // Roboto is hosted with the site (same files Google serves) and its rules ship inside the stylesheet bundle:
    // no second server to connect to and no extra stylesheet before the first paint. The archived entry no longer lists the Google link either.
    html = html.replace(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com\/css2\?family=Roboto[^"]*"[^>]*\/>/g, '');
    html = html.replace(/<head>/, '<head><link rel="preload" as="font" type="font/woff2" href="/fonts/roboto-latin.woff2" crossorigin=""/>');
    html = html.replace('</head>', `<link rel="stylesheet" href="/storefront-document-refresh.css?v=${ADDON_VERSION}"/></head>`);
    // Install before imported router scripts: these two documents use add-on forms.
    html = html.replace('</head>', inlineScript(inquiryNavigationScript) + inlineScript(sliderSettingsScript) + '</head>');
    const settings = Object.fromEntries(db.site_settings.map((row: any) => [row.key, row.value]));
    const posters = collectionPosters(settings['home_collections'] || [], db.products, db.categories);
    html = html.replace('</head>', `<script>window.CaptainMarineCollections=${JSON.stringify(posters).replace(/</g,'\\u003c')};</script></head>`);
    const hero = heroSliderSchema.safeParse(settings['hero_slider']);
    const heroBase = hero.success ? hero.data : defaultHeroSlider;
    // Admin > Slider Settings (slider_settings.hero) overrides the older hero autoplay fields.
    const heroCentral = ((settings['slider_settings'] as any) || {})['hero'] || {};
    const heroNum = (v: unknown, d: number, lo: number, hi: number) => { const n = Number(v); return v !== '' && v != null && Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
    const heroConfig = { ...heroBase, autoplay: heroCentral.enabled !== undefined ? heroCentral.enabled !== false : heroBase.autoplay, seconds: heroNum(heroCentral.seconds, heroBase.seconds, 1, 60), transition_ms: heroNum(heroCentral.transition_ms, 620, 0, 5000), manual: heroCentral.manual !== false };
    // Any storefront document can navigate Home without a document reload.
    // Load the scoped slider styles and fallback settings before that navigation.
    settings['hero_slider'] = heroConfig;
    const variantMap = (settings['image_variants'] || {}) as Record<string, {url:string;width:number}[]>;
    const heroSrcsets: Record<string,string> = Object.fromEntries(heroConfig.slides.flatMap(sl=>{const variants=variantMap[sl.image];return sl.image && variants?.length ? [[sl.image,[...variants].sort((a,b)=>a.width-b.width).map(v=>`${v.url} ${v.width}w`).join(', ')]] : [];}));
    html = html.replace('</head>', `<link rel="stylesheet" href="/hero-slider.css?v=${ADDON_VERSION}"/><script>window.CaptainMarineHeroDefault=${JSON.stringify(heroConfig).replace(/</g,'\\u003c')};window.CaptainMarineHeroSrcsets=${JSON.stringify(heroSrcsets).replace(/</g,'\\u003c')};</script></head>`);
    if(clean === '/') {
      html = html.replace(/<section class="marine-hero"[^]*?<\/section>/, heroSliderMarkup(heroConfig, heroSrcsets));
      // Featured sliders render after the page starts; hold their room from the first paint so the sections below do not jump.
      const sliders = reservedTopSliders(settings['home_products'], db.products as Array<Record<string, unknown>>);
      // Kept in head (not on <html>), because the archived app may re-create the document element while it starts.
      if (sliders > 0) html = html.replace('</head>', '<style id="cm-home-reserve-count">:root{--cm-home-slider-count:' + Math.min(sliders, 4) + '}</style><style id="cm-home-reserve">' + homeReserveCss.replace(/\/\*[^]*?\*\//g, '').replace(/\s+/g, ' ').trim() + '</style></head>');
    }
    const businessContact = resolveBusinessContact(settings['contact']);
    // Archived pages still contain retired addresses; serve the official email from settings.
    html = html.replace(/sales@genuine-marine\.com|captainmarinedmc@gmail\.com/g, escapeHtml(businessContact.email));
    // The top bar is final in the first paint: the same markup is reused by the archived header (SiteChrome), so nothing is inserted or moved after load.
    const chromeHeader = resolveChrome(settings['header_footer']).header;
    html = html.replace(/(<div class="store-container navigation-inner">)([^]*?)(<\/div>)/,(_,open,inner,close)=>open+headerNavigationMarkup(inner,chromeHeader,clean)+close);
    const topbarHeader = { ...chromeHeader, shipping: String(chromeHeader.shipping || '⚓ Free shipping on orders above 1,000 AED! ⚓'), show_topbar: chromeHeader.show_topbar !== false };
    const topbarState = { html: topbarInnerHtml(topbarHeader, businessContact), hidden: !topbarHeader.show_topbar, shipping: topbarHeader.shipping };
    html = html.replace(/<div class="top-strip">[^]*?(?=<div class="store-container main-header")/, topbarHtml(topbarHeader, businessContact));
    html = html.replace('</head>', `<script>window.CaptainMarineTopbar=${JSON.stringify(topbarState).replace(/</g, '\\u003c')};</script></head>`);
    html = html.replace('</head>', `<script>window.CaptainMarineBusinessContact=${JSON.stringify(businessContact).replace(/</g, '\\u003c')};</script><script src="/storefront-contact.js?v=${ADDON_VERSION}" defer></script></head>`);
    // Start fetching the catalog product list in parallel with JS bundles on listing pages and reuse embedded catalog tables before async bundles run.
    if (clean === '/' || clean === '/shop' || clean.startsWith('/category/')) {
      html = html.replace('</head>', `<script>window.__cmProductsEarly=fetch('/local-sb/rest/v1/products?select=*&order=created_at.desc',{headers:{accept:'application/json'}});window.__cmProductsEarly.catch(function(){window.__cmProductsEarly=null;});setTimeout(function(){window.__cmProductsEarly=null;},10000);</script></head>`);
    }
    html = html.replace('</head>', `<script>(function(){var o=window.fetch,at=Date.now(),used={};window.fetch=function(i,n){try{var u=new URL(typeof i==='string'||i instanceof URL?i:i.url,location.href);var m=String((n&&n.method)||(i instanceof Request?i.method:'GET')).toUpperCase();if(m==='GET'&&u.origin===location.origin&&/^\\/(?:local-sb|sb)\\/rest\\/v1\\/(?:products|categories|brands|site_settings)$/.test(u.pathname)){var t=u.pathname.split('/').pop(),b=window.CaptainMarineCatalog;if(t==='products'&&window.__cmProductsEarly&&u.searchParams.get('select')==='*'&&u.searchParams.get('order')==='created_at.desc'){return window.__cmProductsEarly.then(function(r){return r.clone();});}if(b&&Date.now()-at<15000&&!used[t]&&u.searchParams.get('select')==='*'&&Array.from(u.searchParams.keys()).every(function(k){return k==='select'||k==='order';})){var rows=t==='categories'?b.categories:t==='brands'?b.brands:t==='site_settings'?Object.keys(b.settings||{}).map(function(k){return{key:k,value:b.settings[k]};}):null;if(rows){used[t]=1;return Promise.resolve(new Response(JSON.stringify(rows),{headers:{'Content-Type':'application/json'}}));}}}}catch(_){}return o.apply(this,arguments);};})();</script></head>`);
    const variableSlugs = db.products.filter((p: any) => p.hidden !== true && !p._deleted && p.product_type === 'variable' && Array.isArray(p.variations) && p.variations.some((v: any) => v && v.enabled !== false)).map((p: any) => p.slug);
    html = html.replace('</head>', `<script>window.CaptainMarineVariableSlugs=${JSON.stringify(variableSlugs).replace(/</g, '\\u003c')};</script></head>`);
    // Hide the static Contact page Sales Team section before hydration when no team members are configured.
    if (clean === '/contact') {
      const rawTeam = (settings['contact'] as any)?.team;
      let hasTeam = false;
      try { const parsed = typeof rawTeam === 'string' ? JSON.parse(rawTeam) : rawTeam; hasTeam = Array.isArray(parsed) && parsed.length > 0; } catch {}
      if (!hasTeam) html = html.replace(/<section class="contact-team home-section">[^]*?<\/section>/, '');
    }
    if (clean === '/privacy-policy' && !settings['page_privacy']) settings['page_privacy'] = { values: {}, sections: [privacyDisclosure] };
    // Page SEO entries are applied on the server (applySeo) and are not needed in the page; leaving them out keeps every document small.
    const { seo: _seo, ...browserSettings } = settings;
    const filterCounts: Record<string, number> = {}, brandTotals: Record<string, number> = {};
    const categoryParents = new Map(db.categories.map(c=>[c['id'], c['parent_id']]));
    for (const p of db.products) {
      if (p['hidden'] === true || p['_deleted']) continue;
      const seen = new Set<string>();
      for (const id of [p['category_id'], ...(p['category_ids'] || [])]) {
        let current = id;
        while (current && !seen.has(current)) { seen.add(current); current = categoryParents.get(current); }
      }
      for (const id of seen) filterCounts[id] = (filterCounts[id] || 0) + 1;
      if (p['brand']) brandTotals[p['brand']] = (brandTotals[p['brand']] || 0) + 1;
    }
    const catalog = JSON.stringify({ categories: [...db.categories].sort((a: any, b: any) => a.sort_order - b.sort_order), brands: db.brands, filterCounts, brandTotals, settings: browserSettings }).replace(/</g, '\\u003c');
    const pageKey = (Object.keys(websitePages) as PageKey[]).find(k => websitePages[k].path === clean);
    if (pageKey) {
      const config = JSON.stringify({ key: pageKey, ...websitePages[pageKey] }).replace(/</g, '\\u003c');
      html = html.replace('</head>', `<script>window.CaptainMarinePage=${config};</script><script src="/storefront-pages.js?v=${ADDON_VERSION}" defer></script></head>`);
    }
    const contact = (settings['contact'] ?? {}) as { address?: string; whatsapp?: string; hours?: string };
    html = html.replace(/(<p class="fc-row"><span><svg[^]*?<\/svg><\/span>)Dubai, United Arab Emirates/g, (_, prefix) => prefix + escapeHtml(contact.address ?? 'Dubai, United Arab Emirates'))
      .replace(/(<p class="fc-row"><span>⏱<\/span>)Contact us for visiting hours/g, (_, prefix) => prefix + escapeHtml(contact.hours ?? 'Contact us for visiting hours'))
      .replace(/(<a class="fc-row" href=")https:\/\/wa.me\/8801828525386("[^>]*><span>☎<\/span>)\+880 1828 525386/g, (_, prefix, suffix) => prefix + `https://wa.me/${businessContact.whatsappDigits}` + suffix + escapeHtml(businessContact.whatsapp));
    html = html.replace(/8801828525386/g, businessContact.whatsappDigits).replace(/\+880 1828 525386/g, escapeHtml(businessContact.whatsapp));
    // The saved /shop document has an empty filter list; pre-fill it with the live catalog so the page doesn't jump when it loads.
    if (clean === '/shop') { html = prefillShopFilters(html, db, brandTotals); const ceiling = catalogPriceCeiling(db.products.filter(p=>p['hidden']!==true)); html = html.replace(/(<input[^>]*type="range"[^>]*max=")\d+("[^>]*value=")\d+(")/, `$1${ceiling}$2${ceiling}$3`); }
    if (clean === '/shop') html = html.replace('<section class="shop-banner">', '<section class="shop-banner"><img src="/images/marine-yacht.webp" alt="" width="1920" height="800"/>');
    html = html.replace('</head>', `<script>window.CaptainMarineRecovery=new URLSearchParams(location.hash.slice(1)).get('type')==='recovery';window.CaptainMarineCatalog=${catalog};window.CaptainMarineCloud=${JSON.stringify({ url: import.meta.env['VITE_SUPABASE_URL'], key: import.meta.env['VITE_SUPABASE_PUBLISHABLE_KEY'] })};</script></head>`);
    html = html.replace('</head>', `<script src="/customer-oauth.js?v=${ADDON_VERSION}" defer></script></head>`);
    html = html.replace('</head>', `<link rel="stylesheet" href="/storefront-customer-otp.css?v=${ADDON_VERSION}"/><script src="/storefront-customer-otp.js?v=${ADDON_VERSION}" defer></script></head>`);
    if (import.meta.env.DEV) html = html.replace('</head>', '<script>window.CaptainMarineOtpDemo=true;window.CaptainMarineOtpDemoCode=String(Math.floor(100000+Math.random()*900000));</script></head>');
    html = html.replace('</head>', `<link rel="stylesheet" href="/storefront-checkout.css?v=${ADDON_VERSION}"/><script>window.CaptainMarineInvoiceScript='/invoice-download.js?v=${ADDON_VERSION}';</script></head>`);
    html = html.replace('</head>', `<script src="/storefront-incomplete.js?v=${ADDON_VERSION}" defer></script></head>`);
    html = html.replace('</head>', `<link rel="stylesheet" href="/storefront-management.css?v=${ADDON_VERSION}"/>${inlineScript(managementScript)}</head>`);
    html = html.replace('</head>', `<script src="/storefront-consent.js?v=${ADDON_VERSION}" defer></script></head>`);
    html = html.replace('</head>', `<link rel="stylesheet" href="/storefront-demo-reviews.css?v=${ADDON_VERSION}"/><script src="/storefront-demo-reviews.js?v=${ADDON_VERSION}" defer></script></head>`);
    html = html.replace('</head>', `<link rel="stylesheet" href="/storefront-variations.css?v=${ADDON_VERSION}"/><link rel="stylesheet" href="/storefront-product-content.css?v=${ADDON_VERSION}"/><script src="/storefront-variations.js?v=${ADDON_VERSION}" defer></script><script src="/storefront-short-description.js?v=${ADDON_VERSION}" defer></script><link rel="stylesheet" href="/storefront-gallery.css?v=${ADDON_VERSION}"/><script src="/storefront-gallery.js?v=${ADDON_VERSION}" defer></script></head>`);
    html = html.replace('</head>', `<script type="module" src="/storefront-chrome.js?v=${ADDON_VERSION}"></script></head>`);
    html = html.replace('</head>', `<link rel="stylesheet" href="/storefront-price-request.css?v=${ADDON_VERSION}"/><link rel="stylesheet" href="/shop-brand-dropdown.css?v=${ADDON_VERSION}"/></head>`);
    html = html.replace('<script type="module" async="" src="/assets/index-XCDTPWL2.js">', '<script>if(window.$_TSR?.router){for(const m of window.$_TSR.router.matches||[]){if(m.l?.categories)m.l.categories=window.CaptainMarineCatalog.categories;if(m.l?.settings)m.l.settings=window.CaptainMarineCatalog.settings;}}</script><script type="module" async="" src="/assets/index-XCDTPWL2.js">');
    const notice = setting<{ enabled?: boolean; text?: string }>(db, 'announcement');
    if (notice?.enabled && notice.text) html = html.replace(/<body([^>]*)>/, (m) => `${m}<div class="cm-announcement" style="background:#f97316;color:#fff;text-align:center;padding:8px 12px;font:600 14px/1.4 system-ui">${notice.text?.replace(/[<>&]/g, '')}</div>`);
    html = html.replace(/(<span class="language">)EN /g, '$1<select class="language-select" aria-label="Language"><option value="en" selected="">English</option><option value="ar-AE">العربية (UAE)</option></select>');
    if (isQuote) html = html.replace(/About Us \| Captain Marine UAE/g, "Get A Quote | Captain Marine UAE")
      .replace(/Discover Captain Marine UAE[^"]*/g, "Request a quote for genuine marine equipment and spare parts from Captain Marine UAE.");
    if (isService) html = html.replace(/About Us \| Captain Marine UAE/g, "Service / Warranty Request | Captain Marine UAE")
      .replace(/Discover Captain Marine UAE[^"]*/g, "Request service or submit a warranty claim for marine equipment from Captain Marine UAE.");
    if (isShipping) html = html.replace(/About Us \| Captain Marine UAE/g, "Shipping & Delivery | Captain Marine UAE")
      .replace(/Discover Captain Marine UAE[^"]*/g, "Store pickup, UAE delivery (free over AED 1,000) and international shipping by quotation from Captain Marine UAE.");
    if (isBrands) html = html.replace(/About Us \| Captain Marine UAE/g, "Our Brands | Captain Marine UAE")
      .replace(/Discover Captain Marine UAE[^"]*/g, "Browse every marine brand Captain Marine UAE supplies and shop products by brand.");
    // These pages reuse the About Us document. Switch the address before the saved storefront
    // router starts, so it never briefly shows its "Page not found" screen.
    // The footer is held one screen down whenever the page's own content is not mounted (first paint, and the moment
    // the saved app redraws itself), so it never jumps under the visitor; the page scripts' html classes drive it after load.
    if (isQuote || isService || isBrands || isShipping) html = html.replace(/<head([^>]*)>/, `<head$1><script>window.CaptainMarineHostedPath=${JSON.stringify(clean)};history.replaceState(history.state,"","/about-us"+location.search+location.hash);</script><style id="cm-hosted-hide">main.about-page{display:none!important}</style><style>html:is(.gq-on,.sw-on,.sd-on,.cmb-on):not(:has(#gq-root,#sw-root,#sd-root,#cmb-page)) footer.site-footer{margin-top:100vh}</style><style id="cm-hosted-reserve">footer.site-footer{margin-top:100vh}</style><script>document.addEventListener("DOMContentLoaded",function(){var s=document.getElementById("cm-hosted-reserve");if(s)s.remove()});</script>`);
    const extras = (isQuote ? '<link rel="stylesheet" href="/quote.css"/><script src="/quote.js" defer></script>' : '') + (isService ? '<link rel="stylesheet" href="/quote.css"/><link rel="stylesheet" href="/service.css"/><script src="/service.js" defer></script>' : '') + (isShipping ? '<script src="/shipping.js?v=' + ADDON_VERSION + '" defer></script>' : '') + '<script src="/storefront-coupon.js" defer></script>';
    html = html.replace("</head>", ('<link rel="stylesheet" href="/storefront-brands.css"/><script src="/storefront-brands.js?v=' + ADDON_VERSION + '" defer></script><link rel="stylesheet" href="/storefront-language.css"/><link rel="stylesheet" href="/storefront-search.css"/><link rel="stylesheet" href="/storefront-layout.css"/><script src="/storefront-topbar.js" defer></script><script src="/storefront-language.js" defer></script><script src="/storefront-search.js" defer></script>'+extras+'</head>').replace(/\.(css|js)"/g, `.$1?v=${ADDON_VERSION}"`));
    html = html.replace(/<img\b[^>]*>/g, (tag, offset: number, whole: string) => {
      const source = tag.match(/\bsrc="([^"]+)"/)?.[1];
      const srcset = source && imageSourceSet(source);
      let next = tag;
      if (srcset && !next.includes('srcset=')) {
        // Round homepage category tiles are at most 112px wide; the small copy is enough (same value the browser add-on uses).
        const homeTile = /class="home-cat"[^>]*><span>$/.test(whole.slice(Math.max(0, offset - 240), offset));
        const size = source.includes('logo') ? '180px' : homeTile ? '160px' : source.startsWith('/media/') && !source.includes('captain-marine') ? '(max-width: 640px) 48vw, 300px' : '100vw';
        next = next.replace(/\/?\>$/, ` srcset="${srcset}" sizes="${size}" decoding="async"/>`).replace(/ decoding="async"(.*) decoding="async"/, ' decoding="async"$1');
      }
      if (clean === '/' && !next.includes('loading=') && !next.includes('fetchpriority="high"') && !source?.includes('captain-marine-logo')) {
        next = next.replace(/\/?\>$/, ' loading="lazy" decoding="async"/>').replace(/ decoding="async"(.*) decoding="async"/, ' decoding="async"$1');
      }
      return next;
    });
    const wm = readWatermarkSettings(settings['watermark']);
    // Changes whenever watermark settings change, so listing images are re-fetched instead of served from old browser copies.
    const wmv = (wm.enabled ? watermarkVersion(wm) : 'off').replace(/[^\w.-]/g, '');
    const uploaded = settings['image_variants'] || {};
    const dynamicImages = Object.fromEntries(Object.entries(uploaded).map(([url,variants])=>{const list=(variants as any[]).sort((a,b)=>a.width-b.width);return [url,{display:list.at(-1),thumb:list[0]}];}));
    const seoProduct = db.products.find(p=>p['slug']===prodSlug);
    html = html.replace('</head>', `<link rel="stylesheet" href="/storefront-performance.css?v=${ADDON_VERSION}"/><script>window.CaptainMarineWmV=${JSON.stringify(wmv)};window.CaptainMarineImages=${JSON.stringify({...imageAssets,...dynamicImages}).replace(/</g, '\\u003c')};window.CaptainMarineProductSeo=${JSON.stringify(seoProduct ? publicRow(seoProduct) : null).replace(/</g,'\\u003c')};</script><script src="/storefront-performance.js?v=${ADDON_VERSION}" defer></script><script src="/storefront-invoice-loader.js?v=${ADDON_VERSION}" defer></script><link rel="stylesheet" href="/storefront-motion.css?v=${ADDON_VERSION}"/><script src="/storefront-motion.js?v=${ADDON_VERSION}" defer></script></head>`);
    html = html.replace('</head>', `<script type="module" src="/storefront-autoplay.js?v=${ADDON_VERSION}"></script></head>`);
    // Do not preload below-fold product tiles or the small header logo ahead of the main image.
    html = html.replace(/<link\b[^>]*rel="preload"[^>]*as="image"[^>]*>/g,'');
    const primary = prodSlug ? db.products.find(p=>p['slug']===prodSlug)?.['image_url'] : clean==='/'?heroConfig.slides.find(s=>s.enabled&&s.image)?.image:clean==='/shop'?'/images/marine-yacht.webp':undefined;
    const productVariants = primary && prodSlug ? variantMap[primary] : undefined;
    const primarySet = clean==='/' && primary ? heroSrcSet(primary, heroSrcsets) : primary && prodSlug ? productVariants?.map(v=>`${v.url} ${v.width}w`).join(', ') || uploadedImageSourceSet(primary, wmv) || imageSourceSet(primary) : '';
    const primarySizes = prodSlug ? '(max-width: 768px) calc(100vw - 32px), 700px' : '(max-width:1280px) 100vw, 1240px';
    const mobilePrimary = clean === '/' ? heroConfig.slides.find(s=>s.enabled&&s.image)?.mobile_image : undefined;
    // The phone preload must offer the same sizes as the slide's <source>, or the full photo downloads as well as the sized one.
    const mobileSet = mobilePrimary ? heroSrcSet(mobilePrimary, heroSrcsets) : '';
    if(primary) html=html.replace('</head>',`<link rel="preload" as="image" href="${escapeHtml(primary)}"${mobilePrimary?' media="(min-width:641px)"':''}${primarySet?` imagesrcset="${escapeHtml(primarySet)}" imagesizes="${primarySizes}"`:''} fetchpriority="high"/>${mobilePrimary?`<link rel="preload" as="image" href="${escapeHtml(mobilePrimary)}" media="(max-width:640px)"${mobileSet?` imagesrcset="${escapeHtml(mobileSet)}" imagesizes="${HERO_MOBILE_SIZES}"`:''} fetchpriority="high"/>`:''}</head>`);
    html = html.replace('</body>',crawlableCatalog(db,clean,search)+'</body>');
  }
  // Patched archived chunks get a new file name (browsers keep script files for a long time); the saved documents still name the old ones.
  if (html) html = html.replaceAll('/assets/routes-03ONgQAk.js', '/assets/routes-CmSpeedV54.js').replaceAll('/assets/product._slug-CmCompleteV32.js', '/assets/product._slug-CmSpeedV54.js').replaceAll('/assets/contact-Cwsgq2rT.js', '/assets/contact-CmSpeedV54.js');
  // Script chunks are needed only once the page is visible: let stylesheets, the font and the first picture go first.
  if (html) html = html.replace(/<link rel="modulepreload" href="([^"]+)"\/>/g, '<link rel="modulepreload" href="$1" fetchpriority="low"/>');
  // One stylesheet request instead of seventeen.
  if (html) html = bundleStylesheetLinks(html, ADDON_VERSION);
  if (html) html=applySeo(html,clean,setting(db,'seo'),db.products.find(p=>`/product/${p['slug']}`===clean),db,search);
  // The page's own full product (long description, specifications) ships with the document, so the product page never waits for it.
  { const own = html && clean.startsWith('/product/') ? db.products.find(p => `/product/${p['slug']}` === clean && !p['_deleted']) : undefined; if (html && own) html = html.replace('</head>', `<script>window.__cmFullProducts=Object.assign(window.__cmFullProducts||{},${JSON.stringify({ [String(own['slug'])]: publicRow(own as Record<string, unknown>) }).replace(/</g, '\\u003c')});</script></head>`); }
  // Unknown addresses still get the official icons and a branded, non-indexed title (never the archived defaults).
  // Built from the processed Home document, so its contact details, branding and settings are the official ones (the raw archive still has the old retailer's).
  const missing = html ? '' : withBrandIcons(await (await servePage('/')).text())
    .replace(/<title>[^<]*<\/title>/, '<title>Page not found | Captain Marine UAE</title>')
    .replace(/<link\b[^>]*rel="canonical"[^>]*>/gi, '')
    .replace(/<meta\b[^>]*name="robots"[^>]*>/gi, '')
    .replace('</head>', '<meta name="robots" content="noindex,follow"/></head>');
  return new Response(html ?? missing, {
    status: html ? 200 : 404,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", ...storefrontSecurityHeaders },
  });
}

const json = (status: number, body: unknown) =>
  new Response(body == null ? "" : JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "access-control-allow-origin": "*",
      "access-control-allow-headers": "*",
      "access-control-allow-methods": "GET,POST,PATCH,PUT,DELETE,OPTIONS,HEAD",
    },
  });

function matchFilter(row: Record<string, unknown>, key: string, expr: string): boolean {
  const i = expr.indexOf(".");
  const op = expr.slice(0, i);
  const val = expr.slice(i + 1);
  const cell = row[key];
  const s = cell == null ? "null" : String(cell);
  switch (op) {
    case "eq": return s === val;
    case "neq": return s !== val;
    case "is": return val === "null" ? cell == null : s === val;
    case "in": return val.replace(/^\(|\)$/g, "").split(",").map((v) => v.replace(/^"|"$/g, "")).includes(s);
    case "ilike": {
      if (key === 'name' && Array.isArray(row['search_keywords']) && row['search_keywords'].some(keyword=>catalogWildcardMatch(String(keyword), val))) return true;
      return catalogWildcardMatch(s, val);
    }
    case "gt": return Number(cell) > Number(val);
    case "gte": return Number(cell) >= Number(val);
    case "lt": return Number(cell) < Number(val);
    case "lte": return Number(cell) <= Number(val);
    default: return true;
  }
}

export function queryRows(rows: Record<string, unknown>[], search: URLSearchParams) {
  let out = rows.filter((row) => {
    for (const [k, v] of search.entries()) {
      if (["select", "order", "limit", "offset", "on_conflict"].includes(k)) continue;
      if (!matchFilter(row, k, v)) return false;
    }
    return true;
  });
  const order = search.get("order");
  if (order) {
    const [col = "", dir = ""] = (order.split(",")[0] ?? "").split(".");
    out = [...out].sort((a, b) => {
      const av = a[col] as never, bv = b[col] as never;
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      if (av < bv) return dir === "desc" ? 1 : -1;
      if (av > bv) return dir === "desc" ? -1 : 1;
      return 0;
    });
  }
  const offset = Number(search.get("offset") || 0);
  const limit = search.get("limit");
  if (offset) out = out.slice(offset);
  if (limit) out = out.slice(0, Number(limit));
  return out;
}

// Tracked products publish their available quantity for the stock badge; variation counts stay private.
const publicRow = (row: Record<string, unknown>) => { const { stock_quantity: _hidden, ...rest } = row; const shownQty = publicStockQuantity(row); if (shownQty !== undefined) rest['stock_quantity'] = shownQty; if (Array.isArray(rest['variations'])) rest['variations'] = rest['variations'].map((v: any) => { if (!v || typeof v !== 'object' || !('stock_qty' in v)) return v; const { stock_qty: qty, ...publicVariation } = v; return v.manage_stock && Number(qty) <= 0 ? { ...publicVariation, stock: 'out' } : publicVariation; }); if (Array.isArray(row['variations']) && row['variations'].length) rest['gallery_urls'] = variationGallery(row as Record<string, any>); return rest; };
const LITE_DROPPED = ['description', 'seo_description', 'spec_rows', 'specifications', 'short_description', 'short_description_plain', 'meta_description', 'seo_title', 'source_url'];
function isWholeList(search: URLSearchParams) {
  return [...search.keys()].every(k => ['select', 'order', 'limit', 'offset'].includes(k)) && (search.get('select') ?? '*') === '*';
}
/** List row without page-only text; `description` becomes a short plain summary (compare page) and `_lite` tells the product page to load the full row. */
export function liteProduct(row: Record<string, unknown>) {
  const out: Record<string, unknown> = { ...row, _lite: true };
  for (const key of LITE_DROPPED) delete out[key];
  const plain = String(row['description'] ?? '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  if (plain) out['description'] = plain.length > 300 ? plain.slice(0, 297).replace(/\s+\S*$/, '') + '…' : plain;
  return out;
}

export async function serveData(request: Request): Promise<Response> {
  if (request.method === "OPTIONS") return json(204, null);
  const url = new URL(request.url);
  if (url.search.length > 4096 || [...url.searchParams].length > 20 || [...url.searchParams.values()].some(value => value.length > 512)) return json(400, { message: 'Catalog filter is too long.' });
  const pathname = url.pathname.replace(/^\/local-sb/, "") || "/";
  if (pathname.startsWith("/auth/v1/")) {
    if (pathname === "/auth/v1/user") return json(401, { message: "not authenticated" });
    return json(400, { message: "Sign-in is not available in this preview" });
  }
  if (pathname.startsWith("/rest/v1/rpc/")) return json(200, false);
  const m = pathname.match(/^\/rest\/v1\/([a-z_]+)$/);
  if (!m) return json(404, { message: "not found" });
  if (!['products', 'categories', 'brands', 'site_settings', 'product_reviews'].includes(m[1] ?? '')) return json(404, { message: 'not found' });
  if (request.method !== "GET" && request.method !== "HEAD") {
    return json(403, { message: "Read-only preview" });
  }
  const DB = (await loadCatalog()) as unknown as Record<string, Record<string, unknown>[]>;
  const rows = DB[m[1] ?? ""] ?? [];
  let result = queryRows(rows, url.searchParams).map(publicRow);
  if (m[1] === 'site_settings') result = result.filter(row => row['key'] !== 'seo');
  // The whole-catalog list (every page loads it) leaves out long page-only text; the product page fetches its own full row by slug.
  if (m[1] === 'products' && isWholeList(url.searchParams)) result = result.map(liteProduct);
  const selection = url.searchParams.get('select');
  if (selection && selection !== '*' && /^[a-z_,]+$/.test(selection)) {
    const fields = selection.split(',');
    result = result.map(row => Object.fromEntries(fields.filter(field => Object.prototype.hasOwnProperty.call(row, field)).map(field => [field, row[field]])));
  }
  const accept = request.headers.get("accept") || "";
  if (accept.includes("vnd.pgrst.object")) {
    return result[0] ? json(200, result[0]) : json(406, { message: "no rows" });
  }
  if (request.method === "HEAD") return json(200, null);
  // Catalog lists are large and identical for every visitor: the browser keeps its copy but asks every time whether it is still
  // current ("no-cache" + ETag), so an unchanged list costs no download and an admin change still shows on the very next read.
  const body = JSON.stringify(result);
  const etag = `"${catalogTag(body)}"`;
  const fresh = (request.headers.get('if-none-match') || '').split(',').some(tag => tag.trim().replace(/^W\//, '') === etag);
  const response = fresh ? new Response(null, { status: 304 }) : json(200, null);
  const headers = new Headers(response.headers);
  headers.set('cache-control', 'no-cache');
  headers.set('etag', etag);
  if (fresh) { headers.delete('content-type'); return new Response(null, { status: 304, headers }); }
  return new Response(body, { status: 200, headers });
}

/** Short content fingerprint (FNV-1a over the text plus its length); only used to tell "same list" from "changed list". */
export function catalogTag(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16) + '-' + text.length.toString(36);
}

const shopChevron = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-chevron-right" aria-hidden="true"><path d="m9 18 6-6-6-6"></path></svg>';
function prefillShopFilters(html: string, db: Awaited<ReturnType<typeof loadCatalog>>, brandTotals: Record<string, number>) {
  const products = db.products.filter((p: any) => !p._deleted && p.hidden !== true);
  const cats = db.categories.filter((c: any) => !c._deleted);
  const brands = (db.brands as any[]).filter(b => !b._deleted && (brandTotals[b.name] || 0) > 0);
  const header = (title: string, total: number) => `<div class="cm-brand-dropdown"><span class="cm-brand-trigger"><span class="cm-filter-symbol" aria-hidden="true">${title === 'Brands' ? '◈' : '▦'}</span><span class="cm-filter-title">${title}</span><span class="cm-brand-total">${total}</span>${shopChevron}</span></div>`;
  return html.replace(/(<aside class="shop-filters">)[^]*?(<h3>Price)/, (_, aside, price) => `${aside}${header('Categories', cats.length)}${header('Brands', brands.length)}${price}`);
}
