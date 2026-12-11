(function () {
  if (typeof document === "undefined") return;
  var P = "/brands", HOST = "/about-us", HOME_LIMIT = 10;
  var active = (window.CaptainMarineHostedPath || location.pathname).replace(/\/+$/, "") === P;
  // Keep the saved router on its supported About Us path until its async entry has started.
  var pageReady = false;
  function allowPage() { requestAnimationFrame(function () { requestAnimationFrame(function () { pageReady = true; run(); }); }); }
  if (document.readyState === 'complete') allowPage(); else window.addEventListener('load', allowPage, { once: true });
  if (active) history.replaceState(history.state, "", HOST);

  // exact viewport width (scrollbar excluded) so the slider can span it with a 5px gap
  function setVw() {
    var w = document.documentElement.clientWidth || window.innerWidth;
    document.documentElement.style.setProperty("--cmc-vw", w + "px");
  }
  setVw();
  window.addEventListener("resize", setVw);

  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href="' + P + '"]');
    if (a) { e.preventDefault(); e.stopImmediatePropagation(); location.assign(P); return; }
    if (active && e.target.closest && e.target.closest("a[href]") && !e.target.closest(".cmb-root")) leave();
  }, true);
  window.addEventListener("popstate", function () { if (active) leave(); });
  function leave() {
    active = false;
    var s = document.getElementById("cmb-page"); if (s) s.remove();
    document.documentElement.classList.remove("cmb-on");
  }
  if (active) document.documentElement.classList.add("cmb-on");

  var brandsP = null;
  var failedLogos = new Set();
  function load() {
    var initial = window.CaptainMarineCatalog && window.CaptainMarineCatalog.brands;
    if (!brandsP) brandsP = (Array.isArray(initial) ? Promise.resolve(initial) : fetch("/local-sb/rest/v1/brands?select=*").then(function (r) { return r.json(); })).then(function (rows) {
      return (rows || []).slice().sort(function (a, b) { return (a.sort_order || 0) - (b.sort_order || 0); })
        .map(function (b) { return { id:b.id, name: b.name, logo: b.logo_url, sort_order: b.sort_order, show_on_home: b.show_on_home, count: 0 }; });
    }).catch(function () { return []; });
    return brandsP;
  }
  var countedBrandsP;
  function loadWithCounts() {
    var initial = window.CaptainMarineCatalog && window.CaptainMarineCatalog.brandTotals;
    if (initial) return load().then(function (list) { return list.map(function (b) { return Object.assign({}, b, { count: initial[b.name] || 0 }); }); });
    if (!countedBrandsP) countedBrandsP = Promise.all([load(), fetch('/local-sb/rest/v1/products?select=brand').then(function (r) { return r.json(); })]).then(function (res) {
      var counts = {};
      (res[1] || []).forEach(function (p) { if (p.brand) counts[p.brand] = (counts[p.brand] || 0) + 1; });
      return res[0].map(function (b) { return Object.assign({}, b, { count: counts[b.name] || 0 }); });
    }).catch(function () { countedBrandsP = null; return []; });
    return countedBrandsP;
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function tile(b) {
    return '<a class="cmb-tile" href="/shop?brand=' + encodeURIComponent(b.name) + '" aria-label="' + esc(b.name) + '">' +
      '<span class="cmb-logo">' + (b.logo ? '<img src="' + esc(b.logo) + '" alt="' + esc(b.name) + '" loading="lazy" decoding="async"/>' : '<b>' + esc(b.name) + '</b>') + '</span>' +
      (b.count ? '<span class="cmb-count">' + b.count + (b.count === 1 ? " product" : " products") + '</span>' : '') + '</a>';
  }
  // Logos often carry big transparent margins; trim them so every logo fills its box equally.
  function trimLogo(img) {
    function run() {
      if (img.dataset.trimmed || !img.naturalWidth) return; img.dataset.trimmed = '1';
      try {
        var scale = Math.min(1, 320 / Math.max(img.naturalWidth, img.naturalHeight));
        var w = Math.max(1, Math.round(img.naturalWidth * scale)), h = Math.max(1, Math.round(img.naturalHeight * scale)), c = document.createElement('canvas');
        c.width = w; c.height = h; var x = c.getContext('2d'); x.drawImage(img, 0, 0, w, h);
        var d = x.getImageData(0, 0, w, h).data, l = w, t = h, r = -1, bt = -1;
        for (var yy = 0; yy < h; yy++) for (var xx = 0; xx < w; xx++) {
          var k = (yy * w + xx) * 4;
          if (d[k + 3] > 24 && !(d[k] > 245 && d[k + 1] > 245 && d[k + 2] > 245)) { if (xx < l) l = xx; if (xx > r) r = xx; if (yy < t) t = yy; if (yy > bt) bt = yy; }
        }
        if (r < 0 || (r - l + 1) * (bt - t + 1) > w * h * 0.9) return;
        var o = document.createElement('canvas'); o.width = r - l + 1; o.height = bt - t + 1;
        o.getContext('2d').drawImage(c, l, t, o.width, o.height, 0, 0, o.width, o.height);
        img.src = o.toDataURL('image/png');
      } catch (e) {}
    }
    if (img.complete) run(); else img.addEventListener('load', run, { once: true });
  }
  function trimAll(root) {
    var run = function () { if (root.isConnected) root.querySelectorAll('.cmb-logo img').forEach(trimLogo); };
    if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 1500 }); else setTimeout(run, 250);
  }
  document.addEventListener('error', function (event) {
    var img = event.target;
    if (!img || img.tagName !== 'IMG' || !img.closest('.cmb-logo')) return;
    var label = document.createElement('b'); label.textContent = img.alt;
    img.replaceWith(label);
  }, true);
  var arrow = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m12 16 4-4-4-4M8 12h8"/></svg>';

  function mountHome() {
    var sec = document.querySelector("section.brand-heading");
    if (!sec || sec.querySelector(".cmb-root")) return;
    Promise.all([loadWithCounts(),Promise.resolve([{value:window.CaptainMarineCatalog?.settings?.home_brands||{}}]),import('/storefront-selections.js?v=20261211-complete-v32')]).then(function (res) {
      var cfg=res[1]?.[0]?.value||{},list=res[2].homeBrands(res[0],cfg);
      if (!sec.isConnected || sec.querySelector(".cmb-root")) return;
      sec.classList.add("cmb-ready");
      sec.insertAdjacentHTML("beforeend",
        '<div class="cmb-root cmb-home"><div class="cmb-head"><h2>Shop By Brand</h2><i aria-hidden="true"></i><p>Top marine brands we supply worldwide.</p></div>' +
        '<div class="cmb-grid">' + list.map(tile).join("") + '</div>' +
        '<div class="cmb-more"><a class="cmb-btn" href="' + P + '">View All Brands ' + arrow + '</a></div></div>');
      trimAll(sec);
      mountCollections();
    });
  }
  function mountPage() {
    if (!active || !pageReady || document.getElementById("cmb-page")) return;
    var main = document.querySelector("main.about-page");
    if (!main) return;
    main.insertAdjacentHTML("afterend", '<section id="cmb-page" class="cmb-root cmb-page"><div class="cmb-hero"><div class="store-container"><h1>Our Brands</h1><p>Captain Marine supplies genuine equipment and spare parts from trusted marine brands. Choose a brand to see all of its products.</p></div></div><div class="store-container"><div class="cmb-grid cmb-grid-all"></div></div></section>');
    document.title = "Our Brands | Captain Marine UAE";
    if (location.pathname === HOST) History.prototype.replaceState.call(history, history.state, "", P);
    loadWithCounts().then(function (list) {
      var g = document.querySelector("#cmb-page .cmb-grid");
      if (g) g.innerHTML = list.length ? list.map(tile).join("") : '<p class="muted">No brands yet.</p>';
      if (g) trimAll(g);
    });
  }

  function safeLink(v) { return typeof v === "string" && ((v.startsWith("/") && !v.startsWith("//")) || /^https:\/\//.test(v)) ? v : ""; }
  var collectionsP = null, collectionsPending = false;
  function mountCollections() {
    var sec = document.querySelector("section.brand-heading");
    if (!sec || document.getElementById("cmc-root")) return;
    if (!sec.querySelector(".cmb-root")) return;
    if (collectionsPending) return;
    if (!collectionsP && window.CaptainMarineCollections) collectionsP = Promise.resolve([{value:window.CaptainMarineCollections}]);
    if (!collectionsP) collectionsP = fetch("/local-sb/rest/v1/site_settings?select=*&key=eq.home_collections").then(function (r) { if (!r.ok) throw new Error("Collections unavailable"); return r.json(); });
    collectionsPending = true;
    collectionsP.then(function (rows) {
      var list = (rows && rows[0] && rows[0].value) || [];
      if (!list.length || !sec.isConnected || location.pathname !== "/" || document.getElementById("cmc-root")) return;
      var slides = list.map(function (c, i) {
        return '<div class="cmc-slide' + (i ? "" : " is-on") + '" role="group" aria-roledescription="slide" aria-label="' + (i + 1) + ' / ' + list.length + '">' +
          '<div class="cmc-text"><span class="cmc-kicker">Featured Collection</span><h2>' + esc(c.title) + '</h2><p>' + esc(c.text || "") + '</p>' +
          '<a class="cmc-btn" href="' + esc(safeLink(c.link) || (c.product ? '/product/' + encodeURIComponent(c.product) : '/category/' + encodeURIComponent(c.category))) + '">' + esc(c.button || "View The Collection") + ' ' + arrow + '</a></div>' +
          '<div class="cmc-media cmc-real-products' + (c.custom ? ' cmc-custom' : '') + '">' + (c.photos || []).map(function(photo,j){return '<figure class="cmc-product-shot"><img src="'+esc(photo.src)+'" alt="'+esc(photo.name)+'" width="400" height="400" loading="lazy" decoding="async"/><figcaption>'+esc(photo.name)+'</figcaption></figure>';}).join('') + '</div></div>';
      }).join("");
      var dots = list.map(function (_, i) { return '<button type="button" class="cmc-dot' + (i ? "" : " is-on") + '" aria-label="Go to slide ' + (i + 1) + '"></button>'; }).join("");
      sec.insertAdjacentHTML("afterend", '<section id="cmc-root" class="cmc store-container" aria-label="Featured collections"><div class="cmc-frame">' + slides +
        '<button type="button" class="cmc-arrow cmc-prev" aria-label="Previous collection">&#8249;</button><button type="button" class="cmc-arrow cmc-next" aria-label="Next collection">&#8250;</button>' +
        '<div class="cmc-dots">' + dots + '</div></div></section>');
      var root = document.getElementById("cmc-root"), idx = 0, timer;
      var cfg = (window.CMSliders && window.CMSliders.get("collections")) || { enabled: true, seconds: 6, transition_ms: 700, manual: true };
      root.style.setProperty("--cmc-ms", cfg.transition_ms + "ms");
      if (!cfg.manual) root.classList.add("cm-manual-off");
      var ss = root.querySelectorAll(".cmc-slide"), ds = root.querySelectorAll(".cmc-dot");
      function go(n) { idx = (n + ss.length) % ss.length; ss.forEach(function (x, i) { x.classList.toggle("is-on", i === idx); }); ds.forEach(function (x, i) { x.classList.toggle("is-on", i === idx); }); }
      function auto() { clearInterval(timer); if (!cfg.enabled) return; timer = setInterval(function () { if (!root.isConnected) { clearInterval(timer); return; } go(idx + 1); }, cfg.seconds * 1000); }
      root.querySelector(".cmc-prev").onclick = function () { go(idx - 1); auto(); };
      root.querySelector(".cmc-next").onclick = function () { go(idx + 1); auto(); };
      ds.forEach(function (d, i) { d.onclick = function () { go(i); auto(); }; });
      var x0 = null;
      root.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, { passive: true });
      root.addEventListener("touchend", function (e) { if (x0 == null) return; var dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) { go(idx + (dx < 0 ? 1 : -1)); auto(); } x0 = null; });
      root.addEventListener("mouseenter", function () { clearInterval(timer); });
      root.addEventListener("mouseleave", auto);
      auto();
    }).catch(function () { collectionsP = null; }).finally(function () { collectionsPending = false; });
  }
  function mountMenuLogos() {
    var links = document.querySelectorAll('header a[href*="brand="]');
    if (!links.length) return;
    load().then(function (list) {
      links.forEach(function (link) {
        var name = new URL(link.href, location.origin).searchParams.get("brand");
        var brand = list.find(function (b) { return b.name === name; });
        if (!brand || !brand.logo || link.querySelector('.cmb-menu-logo')) return;
        var initial = link.querySelector('.dd-initial');
        if (!initial || initial.querySelector('svg') || initial.textContent.trim() !== name.slice(0, 1)) return;
        var img = document.createElement('img');
        img.className = 'cmb-menu-logo'; img.loading = 'lazy'; img.src = brand.logo; img.alt = brand.name; img.decoding = 'async';
        initial.classList.add('cmb-menu-logo-wrap');
        initial.replaceChildren(img);
      });
    });
  }
  function mountFilterLogos() {
    var labels = document.querySelectorAll('aside.shop-filters > label:has(input[type="checkbox"])');
    if (!labels.length) return;
    load().then(function (list) {
      labels.forEach(function (label) {
        if (!label.isConnected || label.querySelector('.cmb-filter-logo')) return;
        var name = label.textContent.replace(/\s*\(\d+\)\s*$/, '').trim();
        var brand = list.find(function (b) { return b.name === name; });
        var input = label.querySelector('input');
        if (!brand || !brand.logo || !input) return;
        var img = document.createElement('img');
        img.className = 'cmb-filter-logo'; img.loading = 'lazy'; img.src = brand.logo; img.alt = ''; img.width = 64; img.height = 40; img.decoding = 'async';
        img.addEventListener('error', function () { img.hidden = true; });
        input.insertAdjacentElement('afterend', img);
      });
    });
  }
  // Single product page: the brand's logo sits right after the SKU; nothing shows when the product has no brand or the brand has no logo.
  function mountProductBrand() {
    if (!location.pathname.startsWith('/product/')) return;
    var product = window.CaptainMarineProductSeo;
    var meta = document.querySelector('.product-page .detail-rating, .reference-product .detail-rating');
    if (!meta) return;
    var slug = decodeURIComponent(location.pathname.slice(9).replace(/\/+$/, ''));
    var shown = document.querySelector('.product-page .detail-info .detail-brand, .reference-product .detail-info .detail-brand');
    // After in-site navigation the page data belongs to the first product, so use the brand label the product page shows.
    var name = product && product.slug === slug && typeof product.brand === 'string' ? product.brand.trim() : (shown ? (shown.textContent || '').trim() : '');
    var cur = meta.querySelector('.cmb-product-brand');
    if (cur && cur.getAttribute('data-brand') === name) return;
    if (cur) cur.remove();
    if (!name) return;
    load().then(function(list) {
      if (!meta.isConnected || meta.querySelector('.cmb-product-brand')) return;
      var brand = list.find(function(b) { return String(b.name || '').trim().toLowerCase() === name.toLowerCase(); });
      if (!brand || !brand.logo || failedLogos.has(brand.logo)) return;
      var a = document.createElement('a'); a.className = 'cmb-product-brand'; a.setAttribute('data-brand', name);
      a.href = '/shop?brand=' + encodeURIComponent(brand.name); a.setAttribute('aria-label', 'Brand: ' + brand.name); a.title = brand.name;
      var img = document.createElement('img'); img.src = brand.logo; img.alt = brand.name; img.width = 120; img.height = 40; img.decoding = 'async';
      img.addEventListener('error', function () { failedLogos.add(brand.logo); a.remove(); });
      var label = document.createElement('span'); label.className = 'cmb-product-brand-label'; label.textContent = 'Brand:';
      a.append(label, img); trimLogo(img);
      var sku = Array.prototype.find.call(meta.querySelectorAll(':scope > span'), function (s) { return s.classList.contains('cm-var-sku-host') || /^SKU:/.test((s.textContent || '').trim()); });
      if (sku) sku.insertAdjacentElement('afterend', a); else meta.append(a);
    });
  }
  function run() { mountProductBrand(); mountMenuLogos(); mountFilterLogos(); if (active) mountPage(); else if (location.pathname === "/") { mountHome(); mountCollections(); } }
  function start() {
    setTimeout(run, 0);
    var t;
    new MutationObserver(function () {
      if (t) return;
      t = setTimeout(function () { t = null; run(); }, 200);
    }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState !== "loading") start(); else document.addEventListener("DOMContentLoaded", start);
})();
