/* Product variations on the saved storefront: attribute buttons, swatches or dropdowns, per-variation price/SKU/stock/image,
   only valid combinations, required selection and cart lines "<product>::<variation>" (priced again on the server). */
(function () {
  if (window.__cmVariations) return; window.__cmVariations = true;
  var store = null, fmt = function (n) { return '\u20C3 ' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var variableSlugs = null, current = null, selected = {}, cache = {}, imageDismissed = false;
  var STOCK = { in: 'In Stock', low: 'Low Stock', out: 'Out of Stock' };
  // Colour values are still recognizable when an older attribute used text buttons.
  var colors = { blue: '#2563eb', 'warm white': '#fff1cc', 'warm-white': '#fff1cc', 'cool white': '#f0f8ff', white: '#ffffff', black: '#111111', red: '#dc2626', green: '#16a34a', yellow: '#facc15', silver: '#c0c0c0', grey: '#808080', gray: '#808080', 'navy blue': '#1e3a8a', 'light blue': '#93c5fd', 'dark blue': '#1e3a8a' };
  function cartApi() { return store || (store = import('/assets/category-tree-B1Sz1nV8.js').then(function (m) { return m.s; })); }
  function slugOf(path) { var m = /^\/product\/([^/?#]+)/.exec(path || ''); return m ? decodeURIComponent(m[1]) : ''; }
  function loadSlugs() {
    if (!variableSlugs) {
      if (Array.isArray(window.CaptainMarineVariableSlugs)) {
        var preset = new Set(window.CaptainMarineVariableSlugs);
        variableSlugs = Promise.resolve(preset); variableSlugs.__set = preset;
      } else {
        variableSlugs = fetch('/api/product-variations').then(function (r) { return r.json(); }).then(function (d) { return new Set(d.slugs || []); }).catch(function () { return new Set(); });
      }
    }
    return variableSlugs;
  }
  function loadProduct(slug) { if (!cache[slug]) cache[slug] = fetch('/api/product-variations?slug=' + encodeURIComponent(slug)).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { cache[slug] = null; return null; }); return cache[slug]; }
  function attrs(p) {
    if (p.attributes && p.attributes.length) return p.attributes;
    var out = []; p.variations.forEach(function (v) { v.attributes.forEach(function (a) { var e = out.find(function (x) { return x.name === a.name; }); if (!e) out.push(e = { name: a.name, display: 'buttons', values: [] }); if (!e.values.some(function (x) { return x.value === a.value; })) e.values.push({ value: a.value, color: '' }); }); }); return out;
  }
  function matches(v, sel) { return Object.keys(sel).every(function (k) { return v.attributes.some(function (a) { return a.name === k && a.value === sel[k]; }); }); }
  function complete() { return current && attrs(current).every(function (a) { return selected[a.name]; }); }
  function chosen() { if (!complete()) return null; return current.variations.find(function (v) { return matches(v, selected) && v.attributes.length === Object.keys(selected).length; }) || current.variations.find(function (v) { return matches(v, selected); }) || null; }
  function possible(trial) { return current.variations.some(function (v) { return v.stock !== 'out' && matches(v, trial); }); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function choose(name, val) { if (val === '' || selected[name] === val) delete selected[name]; else selected[name] = val; imageDismissed = false; render(); }
  function showImage(info, v) {
    var media = document.querySelector('main.product-page .gallery-main .detail-media'); if (!media) return;
    var mine = media.querySelector('.cm-var-image');
    var src = v && v.image_url && !imageDismissed ? v.image_url : '';
    if (!src) { if (mine) mine.remove(); return; }
    if (!mine) { mine = el('img', 'cm-var-image'); mine.addEventListener('click', function () { var base = media.querySelector('img.zoomable'); if (base) base.click(); }); media.appendChild(mine); }
    if (mine.getAttribute('src') !== src) { mine.src = src; mine.alt = (current ? current.name + ' – ' : '') + v.attributes.map(function (a) { return a.value; }).join(', '); }
  }
  function render() {
    var info = document.querySelector('main.product-page .detail-info'); if (!info || !current) return;
    var box = info.querySelector('.cm-variations'); var qty = info.querySelector('.qty-row'); if (!qty) return;
    if (!box) { box = el('div', 'cm-variations'); qty.parentNode.insertBefore(box, qty); }
    box.textContent = '';
    var list = attrs(current);
    list.forEach(function (a) {
      var group = el('div', 'cm-var-group cm-var-type-' + (a.display || 'buttons'));
      var label = el('p', 'cm-var-label'); label.appendChild(el('span', '', (a.label || a.name) + ': ')); label.appendChild(el('strong', '', selected[a.name] || 'Choose an option')); group.appendChild(label);
      if (a.display === 'dropdown') {
        var sel = el('select', 'cm-var-select'); sel.setAttribute('aria-label', a.label || a.name);
        var first = el('option', '', 'Choose ' + (a.label || a.name).toLowerCase()); first.value = ''; sel.appendChild(first);
        a.values.forEach(function (x) { var trial = Object.assign({}, selected); trial[a.name] = x.value; var o = el('option', '', x.value + (possible(trial) ? '' : ' (unavailable)')); o.value = x.value; o.disabled = !possible(trial); if (selected[a.name] === x.value) o.selected = true; sel.appendChild(o); });
        sel.addEventListener('change', function () { choose(a.name, sel.value); });
        group.appendChild(sel); box.appendChild(group); return;
      }
      group.setAttribute('role', 'radiogroup'); group.setAttribute('aria-label', a.label || a.name);
      var row = el('div', 'cm-var-options');
      a.values.forEach(function (x) {
        var trial = Object.assign({}, selected); trial[a.name] = x.value;
        var on = selected[a.name] === x.value;
        var color = x.color || colors[String(x.value).trim().toLowerCase()] || '';
        var swatch = a.display === 'swatch' || !!color;
        var b = el('button', 'cm-var-option' + (on ? ' is-selected' : '') + (swatch ? ' cm-var-swatch' : ''));
        if (swatch) { var dot = el('span', 'cm-var-dot'); dot.style.backgroundColor = color || 'var(--muted)'; dot.setAttribute('aria-hidden', 'true'); b.appendChild(dot); b.appendChild(el('span', 'cm-var-swatch-name', x.value)); }
        else b.textContent = x.value;
        b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', on ? 'true' : 'false'); b.setAttribute('aria-label', (a.label || a.name) + ': ' + x.value); b.title = x.value; b.disabled = !possible(trial);
        b.addEventListener('click', function () { choose(a.name, x.value); });
        row.appendChild(b);
      });
      group.appendChild(row); box.appendChild(group);
    });
    var v = chosen(), unavailable = complete() && (!v || v.stock === 'out');
    if (Object.keys(selected).length) { var reset = el('button', 'cm-var-clear', 'Clear selection'); reset.type = 'button'; reset.addEventListener('click', function () { selected = {}; render(); }); box.appendChild(reset); }
    var msg = el('p', 'cm-var-hint' + (unavailable ? ' is-error' : '')); msg.setAttribute('aria-live', 'polite');
    msg.textContent = !current.variations.length ? 'This product is currently unavailable.' : unavailable ? (v ? 'This option is out of stock. Please choose another option.' : 'This combination is not available. Please choose different options.') : v ? '' : 'Please select ' + list.filter(function (a) { return !selected[a.name]; }).map(function (a) { return (a.label || a.name).toLowerCase(); }).join(' and ') + ' to see the price and add to cart.';
    box.appendChild(msg);
    var price = info.querySelector('.detail-price');
    if (price) {
      var mine = price.querySelector('.cm-var-price');
      if (v) {
        price.classList.add('cm-var-active');
        if (!mine) { mine = el('span', 'cm-var-price'); price.insertBefore(mine, price.firstChild); }
        mine.textContent = '';
        var requestPrice = current.price_on_request === true || Number(v.price) === 0;
        mine.appendChild(el('strong', requestPrice ? 'cm-price-label' : '', requestPrice ? 'Price on Request' : fmt(v.price)));
        if (!requestPrice && v.regular_price > v.price) mine.appendChild(el('s', '', fmt(v.regular_price)));
        var stock = el('span', 'cm-var-stock stock stock-pill ' + v.stock, STOCK[v.stock] || ''); mine.appendChild(stock);
      } else { price.classList.remove('cm-var-active'); if (mine) mine.remove(); }
    }
    var skuSpan = Array.prototype.find.call(info.querySelectorAll('.detail-rating span'), function (s) { return /^SKU:/.test(s.textContent || '') || s.classList.contains('cm-var-sku-host'); });
    var skuMine = info.querySelector('.cm-var-sku');
    if (skuSpan) {
      skuSpan.classList.add('cm-var-sku-host');
      if (v && v.sku) { skuSpan.classList.add('cm-var-hidden'); if (!skuMine) { skuMine = el('span', 'cm-var-sku'); skuSpan.parentNode.insertBefore(skuMine, skuSpan.nextSibling); } skuMine.textContent = 'SKU: ' + v.sku; }
      else { skuSpan.classList.remove('cm-var-hidden'); if (skuMine) skuMine.remove(); }
    } else if (v && v.sku) { var rating = info.querySelector('.detail-rating'); if (rating) { if (!skuMine) { skuMine = el('span', 'cm-var-sku'); rating.appendChild(skuMine); } skuMine.textContent = 'SKU: ' + v.sku; } }
    else if (skuMine) skuMine.remove();
    showImage(info, v);
    var btn = info.querySelector('.detail-cart'); if (btn) btn.classList.toggle('cm-var-needs-choice', !v || v.stock === 'out');
    var selection = { product_id: current.id, variation_id: v ? v.id : '', price: v ? v.price : current.price, label: v ? v.attributes.map(function (a) { return a.name + ': ' + a.value; }).join(', ') : '' };
    window.CMPriceSelection = selection;
    window.dispatchEvent(new CustomEvent('cm-price-selection', { detail: selection }));
  }
  function sync() {
    var slug = slugOf(location.pathname), info = document.querySelector('main.product-page .detail-info');
    if (!slug || !info) return;
    if (current && current.slug === slug) { if (!info.querySelector('.cm-variations')) render(); return; }
    if (sync.loading === slug) return; sync.loading = slug;
    loadProduct(slug).then(function (p) {
      sync.loading = null;
      if (slugOf(location.pathname) !== slug) return;
      current = p && (p.variable || (p.variations && p.variations.length)) ? p : null; selected = {}; imageDismissed = false;
      document.querySelectorAll('.cm-variations,.cm-var-price,.cm-var-sku,.cm-var-image').forEach(function (n) { n.remove(); });
      document.querySelectorAll('.cm-var-active').forEach(function (n) { n.classList.remove('cm-var-active'); });
      if (current) {
        var a = attrs(current);
        var defaults = {}; (current.default_attributes || []).forEach(function (d) { if (a.some(function (x) { return x.name === d.name; })) defaults[d.name] = d.value; });
        if (Object.keys(defaults).length && possible(defaults)) selected = defaults;
        a.forEach(function (x) { if (!selected[x.name] && x.values.length === 1) selected[x.name] = x.values[0].value; });
        render();
      }
    });
  }
  // A gallery picture that belongs to a variation selects that variation.
  function pathOf(u) { try { return decodeURIComponent(new URL(u, location.origin).pathname); } catch (_) { return String(u || ''); } }
  function matchThumb(t) {
    var holder = t.closest('button, a, [class*="thumb"]') || t; var im = t.tagName === 'IMG' ? t : holder.querySelector && holder.querySelector('img'); if (!im || !current) return null;
    var srcs = [im.dataset && im.dataset.cmSource, im.getAttribute('src'), im.currentSrc].filter(Boolean).map(pathOf);
    return (current.variations || []).find(function (v) { return v.enabled !== false && v.image_url && srcs.indexOf(pathOf(v.image_url)) >= 0; }) || null;
  }
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (t && t.closest && current && t.closest('main.product-page .gallery-thumbs, main.product-page .gallery-main button:not(.gallery-zoom), main.product-page [class*="thumb"]')) { imageDismissed = true; var img = document.querySelector('.cm-var-image'); if (img) img.remove(); var hit = matchThumb(t); if (hit) { selected = {}; hit.attributes.forEach(function (x) { selected[x.name] = x.value; }); render(); } }
    var btn = t && t.closest && t.closest('button'); if (!btn) return;
    if (btn.classList.contains('detail-cart') && !btn.classList.contains('cm-request-price') && current && btn.closest('main.product-page')) {
      e.preventDefault(); e.stopImmediatePropagation();
      var v = chosen(), box = document.querySelector('.cm-variations');
      var warn = function (text) { if (!box) return; box.classList.remove('cm-var-shake'); void box.offsetWidth; box.classList.add('cm-var-shake'); var h = box.querySelector('.cm-var-hint'); if (h) { h.textContent = text; h.classList.add('is-error'); } box.scrollIntoView({ block: 'center', behavior: 'smooth' }); };
      if (!v) { var missing = attrs(current).filter(function (a) { return !selected[a.name]; }).map(function (a) { return (a.label || a.name).toLowerCase(); }); warn(missing.length ? 'Please choose ' + missing.join(' and ') + ' before adding this product to your cart.' : 'This combination is not available. Please choose different options.'); return; }
      if (v.stock === 'out') { warn('This option is out of stock. Please choose another option.'); return; }
      var qtyText = btn.closest('.qty-row') && btn.closest('.qty-row').querySelector('.qty span');
      var qty = Math.max(1, Math.min(999, parseInt(qtyText && qtyText.textContent, 10) || 1));
      var names = {}; attrs(current).forEach(function (x) { names[x.name] = x.label || x.name; }); var label = v.attributes.map(function (a) { return (names[a.name] || a.name) + ': ' + a.value; }).join(', ');
      var p = current, image = v.image_url || p.image_url;
      cartApi().then(function (cart) { cart.add({ id: p.id + '::' + v.id, product_id: p.id, variation_id: v.id, variation: label, sku: v.sku, name: p.name + ' – ' + label, price: Number(v.price), old_price: v.regular_price > v.price ? v.regular_price : null, image: image, image_url: image, slug: p.slug }, qty); });
      return;
    }
    if (/Add to Cart/i.test(btn.textContent || '') && !btn.classList.contains('detail-cart')) {
      var card = btn; var link = null;
      for (var i = 0; i < 6 && card && !link; i++) { card = card.parentElement; link = card && card.querySelector('a[href^="/product/"]'); }
      var slug = link && slugOf(link.getAttribute('href'));
      if (!slug || !variableSlugs) return;
      if (variableSlugs.__set && variableSlugs.__set.has(slug)) { e.preventDefault(); e.stopImmediatePropagation(); link.click(); }
    }
  }, true);
  loadSlugs().then(function (s) { variableSlugs.__set = s; });
  var queued = false;
  new MutationObserver(function () { if (queued) return; queued = true; requestAnimationFrame(function () { queued = false; sync(); }); }).observe(document.documentElement, { childList: true, subtree: true });
  if (document.readyState !== 'loading') sync(); else document.addEventListener('DOMContentLoaded', sync);
})();
