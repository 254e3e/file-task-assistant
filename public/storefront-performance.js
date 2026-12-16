(function () {
  'use strict';
  var images = window.CaptainMarineImages || {};
  var bar, count = 0, delay, reset;
  var navigation = false, historyNavigation = false, initialProduct = window.CaptainMarineProductSeo;
  var cache = new Map();
  var bootstrapAt = Date.now(), bootstrapUsed = new Set();
  var galleryCache = new Map();
  // Product gallery: load the neighbouring photos first, the rest when the browser is idle,
  // and any photo the visitor points at or taps right away, so switching shows a ready image.
  function warmSource(source, urgent) {
    if (!source) return;
    var known = galleryCache.get(source);
    if (known) { if (urgent && known.fetchPriority !== 'high') known.fetchPriority = 'high'; return; }
    var next = new Image();
    next.decoding = 'async'; next.fetchPriority = urgent ? 'high' : 'low';
    if (images[source]) {
      var entry = images[source];
      next.srcset = (entry.thumb ? entry.thumb.url + ' ' + entry.thumb.width + 'w, ' : '') + entry.display.url + ' ' + entry.display.width + 'w';
    } else if (/^\/uploads\/[\w-]+\/[\w-]+\.(jpe?g|png|webp)$/.test(source)) {
      next.srcset = cmSizes(source);
    }
    next.sizes = '(max-width: 768px) calc(100vw - 32px), 700px';
    next.src = source;
    if (next.decode) next.decode().catch(function () {});
    galleryCache.set(source, next);
    if (galleryCache.size > 40) galleryCache.delete(galleryCache.keys().next().value);
  }
  var idle = window.requestIdleCallback || function (fn) { return setTimeout(fn, 400); };
  function warmGallery(image) {
    var gallery = image.closest('.gallery-layout');
    if (!gallery) return;
    var thumbs = Array.from(gallery.querySelectorAll('.gallery-thumbnails img'));
    var index = thumbs.findIndex(function (thumb) { return thumb.getAttribute('src') === image.getAttribute('src'); });
    [index + 1, index - 1].forEach(function (i) {
      var thumb = thumbs[(i + thumbs.length) % thumbs.length];
      warmSource(thumb && thumb.getAttribute('src'), false);
    });
    if (gallery.dataset.cmWarmAll) return;
    gallery.dataset.cmWarmAll = 'true';
    var rest = function () { thumbs.slice(0, 16).forEach(function (thumb) { warmSource(thumb.getAttribute('src'), false); }); };
    if (image.complete) idle(rest); else image.addEventListener('load', function () { idle(rest); }, { once: true });
  }
  function warmIntent(event) {
    var thumb = event.target.closest && event.target.closest('.gallery-thumb, .gallery-thumbnails button');
    var img = thumb && thumb.querySelector('img');
    if (img) warmSource(img.getAttribute('src'), true);
  }
  function syncProductSeo() {
    var head = window.CaptainMarineHead;
    if (head && location.pathname === head.path) {
      // The browser collapses spaces in titles, so compare the collapsed form or this sync re-triggers itself forever.
      var headTitle = String(head.title || '').replace(/\s+/g, ' ').trim();
      if (headTitle && document.title !== headTitle) document.title = headTitle;
      [['description',head.description],['og:title',head.title],['og:description',head.description],['twitter:title',head.title],['twitter:description',head.description],['og:url',head.canonical]].forEach(function(pair){
        var attr=pair[0].indexOf('og:')===0?'property':'name';
        var element=document.head.querySelector('meta['+attr+'="'+pair[0]+'"]');
        if(element && element.content!==pair[1]) element.content=pair[1];
      });
      return;
    }
    if (!initialProduct || location.pathname !== '/product/' + initialProduct.slug) return;
    var title = initialProduct.seo_title || initialProduct.name + ' | Captain Marine UAE';
    title = String(title).replace(/\s+/g, ' ').trim();
    if (document.title !== title) document.title = title;
    var description = String(initialProduct.meta_description || initialProduct.short_description || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
    ['description', 'og:description', 'twitter:description'].forEach(function (name) {
      var attribute = name.indexOf('og:') === 0 ? 'property' : 'name';
      var element = document.head.querySelector('meta[' + attribute + '="' + name + '"]');
      if (element && description && element.content !== description) element.content = description;
    });
    var og = document.head.querySelector('meta[property="og:title"]'); if (og && og.content !== title) og.content = title;
    // A formatted short description stays as written; the SEO text only fills an empty intro.
    if (initialProduct.seo_description && !String(initialProduct.short_description || '').trim()) {
      var intro = document.querySelector('.detail-intro');
      if (intro && intro.textContent !== initialProduct.seo_description) intro.textContent = initialProduct.seo_description;
    }
  }
  function pending() {
    count++;
    if (count !== 1) return;
    delay = setTimeout(function () {
      if (!bar) {
        bar = document.createElement('div');
        bar.className = 'cm-load-progress';
        bar.setAttribute('role', 'status');
        bar.setAttribute('aria-label', document.documentElement.lang === 'ar-AE' ? 'جار التحميل' : 'Loading');
        document.body.appendChild(bar);
      }
      bar.classList.add('is-loading');
      if (navigation && document.querySelector('main h1') && !document.querySelector('.detail-loading, .product-skeleton')) {
        navigation = false; count = 0; settled();
      }
    }, 180);
    clearTimeout(reset); reset = setTimeout(function () { count = 1; navigation = false; settled(); }, 12000);
  }
  function settled() {
    count = Math.max(0, count - 1);
    if (count) return;
    clearTimeout(delay);
    clearTimeout(reset);
    if (bar && !navigation) bar.classList.remove('is-loading');
  }
  var original = window.fetch;
  window.fetch = function (input, init) {
    var url;
    try { url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url, location.href); } catch (_) { return original.apply(this, arguments); }
    // The self-hosted site reads the same public catalog tables under /sb; treat those four reads exactly like the built-in address.
    var path = url.pathname.replace(/^\/sb(\/rest\/v1\/(?:products|categories|brands|site_settings))$/, '/local-sb$1');
    if (url.origin !== location.origin || !/^\/(local-sb\/rest|api\/)/.test(path)) return original.apply(this, arguments);
    var read = String((init && init.method) || (input instanceof Request ? input.method : 'GET')).toUpperCase() === 'GET';
    // Reuse the public category/settings data already shipped in this document once.
    // Filtered reads, writes and later refreshes always go to the server.
    var table = path.split('/').pop(), bootstrap = window.CaptainMarineCatalog;
    if (read && bootstrap && Date.now() - bootstrapAt < 15000 && !bootstrapUsed.has(table) && path === '/local-sb/rest/v1/' + table && url.searchParams.get('select') === '*' && Array.from(url.searchParams.keys()).every(function (k) { return k === 'select' || k === 'order'; })) {
      var rows = table === 'categories' ? bootstrap.categories : table === 'brands' ? bootstrap.brands : table === 'site_settings' ? Object.keys(bootstrap.settings || {}).map(function (key) { return { key: key, value: bootstrap.settings[key] }; }) : null;
      if (rows) { bootstrapUsed.add(table); return Promise.resolve(new Response(JSON.stringify(rows), { headers: { 'Content-Type': 'application/json' } })); }
    }
    if (read && table === 'products' && window.__cmProductsEarly && path === '/local-sb/rest/v1/products' && url.searchParams.get('select') === '*' && url.searchParams.get('order') === 'created_at.desc' && Array.from(url.searchParams.keys()).length === 2) {
      // Every reader in the first seconds (page loader, search, sliders) shares the one early download; the document script drops it afterwards.
      return window.__cmProductsEarly.then(function (r) { return r.clone(); });
    }
    var key = url.href + '|' + ((init && init.headers && JSON.stringify(init.headers)) || '');
    if (read && /^\/local-sb\/rest/.test(path)) {
      var cached = cache.get(key);
      if (cached && Date.now() - cached.at < 3000) return cached.promise.then(function (r) { return r.clone(); });
      pending();
      var promise = original.apply(this, arguments).finally(settled);
      cache.set(key, { at: Date.now(), promise: promise });
      return promise.then(function (r) { return r.clone(); });
    }
    pending(); return original.apply(this, arguments).finally(settled);
  };
  // The watermark version in each listing address makes browsers fetch the new copy after a watermark change.
  function cmSizes(p) { var v = window.CaptainMarineWmV ? '&v=' + window.CaptainMarineWmV : ''; return p + '?w=200' + v + ' 200w, ' + p + '?w=400' + v + ' 400w, ' + p + '?w=700' + v + ' 700w'; }
  function enhance(image) {
    if (image.closest('.cm-hero-slider')) return; // Hero owns its responsive sources and loading priorities.
    var path = image.getAttribute('src') || '', entry = images[path];
    var previousSource = image.dataset.cmSource;
    var galleryImage = image.closest('.gallery-main');
    if (entry && image.dataset.cmSource !== path && !(image.closest('.cm-hero-slider') && image.hasAttribute('srcset'))) {
      image.dataset.cmSource = path;
      image.srcset = (entry.thumb ? entry.thumb.url + ' ' + entry.thumb.width + 'w, ' : '') + entry.display.url + ' ' + entry.display.width + 'w';
      image.sizes = image.closest('.cmb-filter-logo') || image.classList.contains('cmb-filter-logo') ? '64px' : image.closest('.sub-card') ? '(max-width: 640px) 48vw, 240px' : image.closest('.brand, .footer-brand') ? '180px' : image.closest('.gallery-thumbnails') ? '80px' : image.closest('.gallery-main') ? '(max-width: 768px) calc(100vw - 32px), 700px' : image.closest('.home-cat') ? '160px' : image.closest('.product-card, .category-card, .category-directory-item, .cmb-tile, .top-cat-card, .top-cat-item') ? '(max-width: 640px) 48vw, (max-width: 1024px) 30vw, 300px' : '100vw';
      if (!image.hasAttribute('width') && entry.display) { image.width = entry.display.width; image.height = entry.display.height; }
    }
    else if (!entry && /^\/uploads\/[\w-]+\/[\w-]+\.(jpe?g|png|webp)$/.test(path) && image.dataset.cmSource !== path) {
      image.dataset.cmSource = path;
      image.srcset = cmSizes(path);
      image.sizes = image.closest('.gallery-thumbnails, .cmb-filter-logo') ? '80px' : galleryImage ? '(max-width: 768px) calc(100vw - 32px), 700px' : image.closest('.product-card, .category-card, .cmb-tile, .top-cat-card, .sub-card') ? '(max-width: 640px) 48vw, (max-width: 1024px) 30vw, 300px' : '(max-width: 768px) 100vw, 700px';
    } else if (!entry && previousSource && previousSource !== path) {
      image.removeAttribute('srcset'); image.removeAttribute('sizes'); image.dataset.cmSource = path;
    }
    if (galleryImage) {
      image.fetchPriority = 'high';
      if (previousSource && previousSource !== path && image.animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        image.getAnimations().forEach(function (animation) { animation.cancel(); });
        // Slides in from the side the visitor moved towards (set by the gallery add-on); a finger drag continues from where it was released.
        var layout = image.closest('.gallery-layout'), dir = layout && layout.dataset.cmDir === 'prev' ? -1 : 1;
        var slide = function () { image.style.transition = 'none'; image.style.transform = ''; image.animate([{ transform: 'translateX(' + dir * 22 + 'px)', opacity: 0.55 }, { transform: 'translateX(0)', opacity: 1 }], { duration: 240, easing: 'cubic-bezier(.22,.61,.36,1)' }); };
        // A photo that is still downloading slides in once it is ready instead of popping in mid-animation.
        if (image.complete) slide(); else image.addEventListener('load', slide, { once: true });
      }
      warmGallery(image);
    }
    image.decoding = 'async';
    if (image.closest('.gallery-main, .hero, .shop-banner') || image.getAttribute('fetchpriority') === 'high') { image.loading = 'eager'; }
    else if (!image.hasAttribute('loading') && !image.closest('header, .ref-header')) image.loading = 'lazy';
    if (initialProduct && location.pathname === '/product/' + initialProduct.slug && image.closest('.gallery-main') && initialProduct.image_alt) image.alt = initialProduct.image_alt;
    if (image.dataset.cmWatched) return;
    image.dataset.cmWatched = 'true';
    function done() { image.classList.remove('cm-image-pending'); }
    if (!image.complete) image.classList.add('cm-image-pending');
    image.addEventListener('load', done);
    image.addEventListener('error', done);
  }
  function scan(root) {
    if (root.nodeType !== 1) return;
    if (root.tagName === 'IMG') enhance(root);
    root.querySelectorAll('img').forEach(enhance);
  }
  function start() {
    ['pointerover', 'focusin', 'touchstart'].forEach(function (name) { document.addEventListener(name, warmIntent, { passive: true, capture: true }); });
    scan(document.body);
    syncProductSeo();
    new MutationObserver(syncProductSeo).observe(document.head, { childList: true, subtree: true });
    function contentReady() {
      if (!navigation) return;
      var loading = location.pathname.indexOf('/product/') === 0 ? document.querySelector('.detail-loading') : document.querySelector('.product-skeleton, .cm-page-loading');
      if (loading) return;
      navigation = false;
      historyNavigation = false;
      finishPageTransition();
      count = 0; settled();
    }
    var scanRoots = new Set(), scanFrame;
    new MutationObserver(function (mutations) {
      mutations.forEach(function (m) { if (m.type === 'attributes') scanRoots.add(m.target); else m.addedNodes.forEach(function (node) { if (node.nodeType === 1) scanRoots.add(node); }); });
      if (scanFrame) return;
      scanFrame = requestAnimationFrame(function () {
      scanFrame = null;
      scanRoots.forEach(function (node) { if (node.isConnected && !Array.from(scanRoots).some(function (other) { return other !== node && other.contains(node); })) scan(node); });
      scanRoots.clear();
      contentReady();
      syncProductSeo();
      });
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
  }
  document.addEventListener('click', function (event) {
    var a = event.target.closest && event.target.closest('a[href]');
    if (!a || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0 || a.target === '_blank' || a.hasAttribute('download')) return;
    var url = new URL(a.href, location.href);
    if (url.origin !== location.origin || (url.pathname === location.pathname && url.search === location.search)) return;
    navigation = true; historyNavigation = false; pending(); startPageTransition();
  }, true);
  var transitionTimer;
  function startPageTransition() {
    var root = document.documentElement;
    root.classList.remove('cm-page-enter');
    root.classList.add('cm-page-leaving');
    clearTimeout(transitionTimer);
    transitionTimer = setTimeout(finishPageTransition, 8000);
  }
  function finishPageTransition() {
    var root = document.documentElement;
    clearTimeout(transitionTimer);
    if (!root.classList.contains('cm-page-leaving')) return;
    root.classList.remove('cm-page-leaving');
    root.classList.add('cm-page-enter');
    transitionTimer = setTimeout(function () { root.classList.remove('cm-page-enter'); }, 500);
  }
  var push = history.pushState;
  history.pushState = function () { var result = push.apply(this, arguments); settled(); setTimeout(function () { if (navigation && document.querySelector('main h1') && !document.querySelector('.detail-loading, .product-skeleton')) { navigation = false; count = 0; settled(); finishPageTransition(); } }, 250); return result; };
  window.addEventListener('popstate', function () { historyNavigation = true; navigation = true; pending(); setTimeout(function () { settled(); finishPageTransition(); }, 500); });
  // Homepage: if the reserved featured slider never appears (e.g. its filters match nothing), release the room.
  window.addEventListener('load', function () {
    if (!document.getElementById('cm-home-reserve')) return;
    setTimeout(function () {
      if (document.querySelector('main > .home-product-section')) return;
      ['cm-home-reserve', 'cm-home-reserve-count'].forEach(function (id) { var n = document.getElementById(id); if (n) n.remove(); });
    }, 3000);
  });
  window.addEventListener('pagehide', function () { count = 1; settled(); });
  window.addEventListener('pageshow', function () { count = 1; settled(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();// Splits a long one-paragraph product description into readable paragraphs of about three sentences.
(function () {
  function split(root) {
    root.querySelectorAll('.detail-tab-text .cm-rich').forEach(function (rich) {
      rich.querySelectorAll(':scope > p').forEach(function (p) {
        if (p.dataset.cmSplit || p.children.length || p.textContent.length < 420) return;
        var parts = p.textContent.match(/[^.!?]+[.!?]+(\s+|$)|[^.!?]+$/g) || [];
        if (parts.length < 4) return;
        var groups = []; for (var i = 0; i < parts.length; i += 3) groups.push(parts.slice(i, i + 3).join('').trim());
        groups.forEach(function (text, i) { var n = i ? document.createElement('p') : p; n.textContent = text; n.dataset.cmSplit = '1'; if (i) p.parentNode.insertBefore(n, groups.__last ? groups.__last.nextSibling : p.nextSibling); groups.__last = n; });
      });
    });
  }
  var queued = false;
  new MutationObserver(function () { if (queued) return; queued = true; requestAnimationFrame(function () { queued = false; split(document); }); }).observe(document.documentElement, { childList: true, subtree: true });

  // Accessibility touch-ups for the archived storefront markup (names match the visible words, no repeated alt text).
  var a11yQueued = false;
  function a11y() {
    a11yQueued = false;
    document.querySelectorAll('.count-action').forEach(function (el) {
      var label = el.querySelector('.action-label'), count = el.querySelector('.action-icon i');
      if (!label || !label.textContent.trim()) return;
      if (count && count.getAttribute('aria-hidden') !== 'true') count.setAttribute('aria-hidden', 'true');
      var n = count ? count.textContent.trim() : '';
      var name = label.textContent.trim() + (n ? ', ' + n + (n === '1' ? ' item' : ' items') : '');
      if (el.getAttribute('aria-label') !== name) el.setAttribute('aria-label', name);
    });
    // Category picture tiles: the name is already written under the picture.
    document.querySelectorAll('a img[data-cm-source^="/media/"][alt]:not([alt=""])').forEach(function (img) {
      var link = img.closest('a');
      if (link && link.textContent.toLowerCase().indexOf(img.alt.trim().toLowerCase()) >= 0) img.alt = '';
    });
  }
  function queueA11y() { if (!a11yQueued) { a11yQueued = true; requestAnimationFrame(a11y); } }
  queueA11y();
  new MutationObserver(queueA11y).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
})();
