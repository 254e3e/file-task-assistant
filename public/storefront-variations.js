/* Product variations on the saved storefront: option buttons, per-option price/SKU, required selection and cart lines "<product>::<variation>". */
(function () {
  if (window.__cmVariations) return; window.__cmVariations = true;
  var store = null, fmt = function (n) { return '\u20C3 ' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var variableSlugs = null, current = null, selected = {}, cache = {};
  function cartApi() { return store || (store = import('/assets/category-tree-B1Sz1nV8.js').then(function (m) { return m.s; })); }
  function slugOf(path) { var m = /^\/product\/([^/?#]+)/.exec(path || ''); return m ? decodeURIComponent(m[1]) : ''; }
  function loadSlugs() { if (!variableSlugs) variableSlugs = fetch('/api/product-variations').then(function (r) { return r.json(); }).then(function (d) { return new Set(d.slugs || []); }).catch(function () { return new Set(); }); return variableSlugs; }
  function loadProduct(slug) { if (!cache[slug]) cache[slug] = fetch('/api/product-variations?slug=' + encodeURIComponent(slug)).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { cache[slug] = null; return null; }); return cache[slug]; }
  function attrs(p) { var out = []; p.variations.forEach(function (v) { v.attributes.forEach(function (a) { var e = out.find(function (x) { return x.name === a.name; }); if (!e) out.push(e = { name: a.name, values: [] }); if (e.values.indexOf(a.value) < 0) e.values.push(a.value); }); }); return out; }
  function matches(v, sel) { return Object.keys(sel).every(function (k) { return v.attributes.some(function (a) { return a.name === k && a.value === sel[k]; }); }); }
  function chosen() { if (!current) return null; var names = attrs(current); if (names.some(function (a) { return !selected[a.name]; })) return null; return current.variations.find(function (v) { return matches(v, selected); }) || null; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function render() {
    var info = document.querySelector('main.product-page .detail-info'); if (!info || !current) return;
    var box = info.querySelector('.cm-variations'); var qty = info.querySelector('.qty-row'); if (!qty) return;
    if (!box) { box = el('div', 'cm-variations'); qty.parentNode.insertBefore(box, qty); }
    box.textContent = '';
    attrs(current).forEach(function (a) {
      var group = el('div', 'cm-var-group'); group.setAttribute('role', 'radiogroup'); group.setAttribute('aria-label', a.name);
      var label = el('p', 'cm-var-label'); label.appendChild(el('span', '', a.name + ': ')); label.appendChild(el('strong', '', selected[a.name] || 'Choose an option')); group.appendChild(label);
      var row = el('div', 'cm-var-options');
      a.values.forEach(function (val) {
        var trial = Object.assign({}, selected); trial[a.name] = val;
        var possible = current.variations.some(function (v) { return v.stock !== 'out' && matches(v, trial); });
        var b = el('button', 'cm-var-option' + (selected[a.name] === val ? ' is-selected' : ''), val);
        b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', selected[a.name] === val ? 'true' : 'false'); b.disabled = !possible;
        b.addEventListener('click', function () { if (selected[a.name] === val) delete selected[a.name]; else selected[a.name] = val; render(); });
        row.appendChild(b);
      });
      group.appendChild(row); box.appendChild(group);
    });
    var v = chosen(), price = info.querySelector('.detail-price');
    var msg = el('p', 'cm-var-hint'); msg.setAttribute('aria-live', 'polite'); msg.textContent = v ? '' : 'Please select ' + attrs(current).map(function (a) { return a.name.toLowerCase(); }).join(' and ') + ' to see the price and add to cart.'; box.appendChild(msg);
    if (price) {
      var mine = price.querySelector('.cm-var-price');
      if (v) {
        price.classList.add('cm-var-active');
        if (!mine) { mine = el('span', 'cm-var-price'); price.insertBefore(mine, price.firstChild); }
        mine.textContent = '';
        mine.appendChild(el('strong', '', fmt(v.price)));
        if (v.regular_price > v.price) mine.appendChild(el('s', '', fmt(v.regular_price)));
        var pill = price.querySelector('.stock-pill'); if (pill) pill.dataset.cmVarStock = v.stock;
      } else { price.classList.remove('cm-var-active'); if (mine) mine.remove(); }
    }
    var skuSpan = Array.prototype.find.call(info.querySelectorAll('.detail-rating span'), function (s) { return /^SKU:/.test(s.textContent || '') || s.classList.contains('cm-var-sku-host'); });
    if (skuSpan) {
      skuSpan.classList.add('cm-var-sku-host');
      var skuMine = info.querySelector('.cm-var-sku');
      if (v && v.sku) { skuSpan.classList.add('cm-var-hidden'); if (!skuMine) { skuMine = el('span', 'cm-var-sku'); skuSpan.parentNode.insertBefore(skuMine, skuSpan.nextSibling); } skuMine.textContent = 'SKU: ' + v.sku; }
      else { skuSpan.classList.remove('cm-var-hidden'); if (skuMine) skuMine.remove(); }
    }
    var btn = info.querySelector('.detail-cart'); if (btn) btn.classList.toggle('cm-var-needs-choice', !v);
  }
  function sync() {
    var slug = slugOf(location.pathname), info = document.querySelector('main.product-page .detail-info');
    if (!slug || !info) return;
    if (current && current.slug === slug) { if (!info.querySelector('.cm-variations')) render(); return; }
    if (sync.loading === slug) return; sync.loading = slug;
    loadProduct(slug).then(function (p) {
      sync.loading = null;
      if (slugOf(location.pathname) !== slug) return;
      current = p && p.variations && p.variations.length ? p : null; selected = {};
      document.querySelectorAll('.cm-variations,.cm-var-price,.cm-var-sku').forEach(function (n) { n.remove(); });
      document.querySelectorAll('.cm-var-active').forEach(function (n) { n.classList.remove('cm-var-active'); });
      if (current) { var a = attrs(current); a.forEach(function (x) { if (x.values.length === 1) selected[x.name] = x.values[0]; }); render(); }
    });
  }
  document.addEventListener('click', function (e) {
    var btn = e.target && e.target.closest && e.target.closest('button'); if (!btn) return;
    if (btn.classList.contains('detail-cart') && current && btn.closest('main.product-page')) {
      e.preventDefault(); e.stopImmediatePropagation();
      var v = chosen();
      if (!v) { var box = document.querySelector('.cm-variations'); if (box) { box.classList.remove('cm-var-shake'); void box.offsetWidth; box.classList.add('cm-var-shake'); var h = box.querySelector('.cm-var-hint'); if (h) h.textContent = 'Please choose an option before adding this product to your cart.'; box.scrollIntoView({ block: 'center', behavior: 'smooth' }); } return; }
      if (v.stock === 'out') return;
      var qtyText = btn.closest('.qty-row') && btn.closest('.qty-row').querySelector('.qty span');
      var qty = Math.max(1, Math.min(999, parseInt(qtyText && qtyText.textContent, 10) || 1));
      var label = v.attributes.map(function (a) { return a.name + ': ' + a.value; }).join(', ');
      var p = current;
      cartApi().then(function (cart) { cart.add({ id: p.id + '::' + v.id, product_id: p.id, variation_id: v.id, variation: label, sku: v.sku, name: p.name + ' – ' + label, price: Number(v.price), old_price: v.regular_price > v.price ? v.regular_price : null, image: p.image_url, image_url: p.image_url, slug: p.slug }, qty); });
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
