/* Live product suggestions for the header search bar.
   The archived storefront markup is left untouched: this adapter finds the
   existing search input, reads the bundled catalog, and shows matching products
   as soon as 3 characters are typed. */
(function () {
  'use strict';

  var MIN_QUERY = 3;
  var MAX_SUGGESTIONS = 6;
  var CURRENCY = '\u20C3'; // the storefront's dirham glyph, rendered by dirham.woff

  function normalize(value) {
    return String(value == null ? '' : value).toLowerCase().replace(/\s+/g, ' ').trim();
  }

  function startsWord(text, query) {
    return text.split(' ').some(function (word) { return word.indexOf(query) === 0; });
  }

  // In UAE Arabic mode the visible product names are Arabic, so Arabic typing must match too.
  function localized(value) {
    var locale = typeof window === 'undefined' ? null : window.CaptainMarineLanguage;
    if (!locale || typeof locale.translate !== 'function' || typeof locale.current !== 'function') return '';
    if (locale.current() !== 'ar-AE') return '';
    return normalize(locale.translate(value));
  }

  // SKUs and part numbers match without dashes, spaces or dots: "cm00001", "CM-00001" and "cm 00001" are the same code.
  function compact(value) { return normalize(value).replace(/[^a-z0-9\u0600-\u06ff]+/g, ''); }
  function codesOf(product) {
    var list = [product.sku];
    (Array.isArray(product.variations) ? product.variations : []).forEach(function (v) { if (v && v.sku) list.push(v.sku); });
    if (product.part_number) list.push(product.part_number);
    if (product.mpn) list.push(product.mpn);
    return list.filter(Boolean).map(String);
  }
  function codeScore(codes, query) {
    var q = compact(query);
    if (q.length < 2) return 0;
    var best = 0;
    codes.forEach(function (code) { var c = compact(code); if (!c) return; if (c === q) best = Math.max(best, 100); else if (c.indexOf(q) === 0) best = Math.max(best, 70); else if (q.length >= 3 && c.indexOf(q) > -1) best = Math.max(best, 40); });
    return best;
  }
  // Every typed word must appear somewhere (name, brand, SKU, keywords or category), in any order.
  function wordsScore(row, query) {
    var words = query.split(' ').filter(Boolean);
    if (words.length < 2) return 0;
    var hay = row.hay || (row.hay = normalize([row.name, localized(row.name), row.brand, row.codes.join(' '), row.keywords, row.category].join(' ')));
    var compactHay = row.compactHay || (row.compactHay = compact(hay));
    return words.every(function (w) { return hay.indexOf(w) > -1 || compactHay.indexOf(compact(w)) > -1; }) ? 25 : 0;
  }
  /** Shop page filter: same rules as the suggestions (used by the archived product list). */
  function matches(product, query) {
    var text = normalize(query);
    if (!text) return true;
    var row = product.__cmSearchRow;
    if (!row) { row = buildRow(product, {}); try { Object.defineProperty(product, '__cmSearchRow', { value: row, enumerable: false }); } catch (e) { /* frozen */ } }
    return score(row, text) > 0;
  }

  function score(row, query) {
    var name = normalize(row.name);
    if (!name || !query) return 0;
    var code = codeScore(row.codes || [row.sku], query);
    if (code >= 70) return code;
    if (name === query) return 100;
    if (name.indexOf(query) === 0) return 60;
    if (startsWord(name, query)) return 45;
    if (name.indexOf(query) > -1) return 30;
    var arabic = localized(row.name);
    if (arabic) {
      if (arabic === query) return 100;
      if (arabic.indexOf(query) === 0) return 60;
      if (startsWord(arabic, query)) return 45;
      if (arabic.indexOf(query) > -1) return 30;
    }
    if (code) return code;
    if (normalize(row.brand).indexOf(query) > -1) return 20;
    if (normalize(row.keywords).indexOf(query) > -1) return 18;
    if (normalize(row.category).indexOf(query) > -1) return 12;
    return wordsScore(row, query);
  }

  function buildRow(product, names) {
    return {
      name: String(product.name || ''),
      slug: String(product.slug || ''),
      price: Number(product.price || 0),
      image: String(product.image_url || ''),
      brand: String(product.brand || ''),
      sku: String(product.sku || ''),
      codes: codesOf(product),
      keywords: [product.focus_keyword || '', ...(product.search_keywords || []), ...(product.related_keywords || [])].join(' '),
      category: String(names[product.category_id] || '')
    };
  }

  function buildIndex(products, categories) {
    var names = {};
    (categories || []).forEach(function (category) { names[String(category.id)] = category.name; });
    return (products || [])
      .filter(function (product) { return product && !product._deleted && product.status !== 'draft'; })
      .map(function (product) { return buildRow(product, names); })
      .filter(function (row) { return row.slug && row.name; });
  }

  function suggest(rows, query, limit) {
    var text = normalize(query);
    if (text.length < MIN_QUERY) return [];
    return (rows || [])
      .map(function (row) { return { row: row, score: score(row, text) }; })
      .filter(function (hit) { return hit.score > 0; })
      .sort(function (a, b) { return b.score - a.score || a.row.name.localeCompare(b.row.name); })
      .slice(0, limit || MAX_SUGGESTIONS)
      .map(function (hit) { return hit.row; });
  }

  window.CaptainMarineSearch = { buildIndex: buildIndex, suggest: suggest, matches: matches, minQueryLength: MIN_QUERY };

  if (typeof document === 'undefined' || !document.addEventListener) return;

  var index = null, pending = null, active = null, counter = 0;

  function load() {
    if (index) return Promise.resolve(index);
    if (!pending) {
      pending = Promise.all([
        fetch('/local-sb/rest/v1/products').then(function (response) { return response.ok ? response.json() : []; }),
        fetch('/local-sb/rest/v1/categories').then(function (response) { return response.ok ? response.json() : []; })
      ])
        .then(function (data) { index = buildIndex(data[0], data[1]); return index; })
        .catch(function () { pending = null; return []; });
    }
    return pending;
  }

  function close() {
    if (!active) return;
    var input = active.input;
    active.panel.remove();
    input.removeAttribute('aria-expanded');
    input.removeAttribute('aria-activedescendant');
    active = null;
  }

  function place() {
    if (!active) return;
    var rect = active.input.getBoundingClientRect();
    var panel = active.panel;
    panel.style.top = (rect.bottom + 6) + 'px';
    var width = Math.min(Math.max(rect.width, 440), document.documentElement.clientWidth - 20);
    var left = Math.max(10, Math.min(rect.left, document.documentElement.clientWidth - width - 10));
    panel.style.left = left + 'px';
    panel.style.width = width + 'px';
    panel.style.maxHeight = Math.max(160, (window.innerHeight || 800) - rect.bottom - 18) + 'px';
  }

  function element(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.appendChild(document.createTextNode(text));
    return node;
  }

  function priceText(value) {
    var number = Number(value || 0);
    return CURRENCY + ' ' + (Number.isFinite(number) ? number : 0);
  }

  function suggestionRow(row, id) {
    var link = element('a', 'search-suggestion');
    link.href = '/product/' + encodeURIComponent(row.slug);
    link.id = id;
    link.setAttribute('role', 'option');
    link.setAttribute('aria-selected', 'false');
    link.setAttribute('data-active', 'false');
    if (row.image) {
      var image = element('img', 'search-suggestion-image');
      image.src = row.image;
      image.loading = 'lazy';
      image.decoding = 'async';
      image.alt = '';
      image.setAttribute('aria-hidden', 'true');
      link.appendChild(image);
    }
    var body = element('span', 'search-suggestion-body');
    body.appendChild(element('span', 'search-suggestion-name', row.name));
    var meta = element('span', 'search-suggestion-meta');
    if (row.brand) meta.appendChild(element('span', '', row.brand));
    if (row.category) meta.appendChild(element('span', '', row.category));
    body.appendChild(meta);
    link.appendChild(body);
    link.appendChild(element('span', 'search-suggestion-price', priceText(row.price)));
    return link;
  }

  function render(input, query, rows) {
    if (active && active.input !== input) close();
    if (!active) active = { input: input, panel: null, items: [], index: -1, query: query };
    var panel = active.panel;
    if (!panel) {
      panel = document.createElement('div');
      panel.className = 'search-suggestions';
      panel.id = 'search-suggestions-' + (++counter);
      panel.setAttribute('role', 'listbox');
      panel.addEventListener('mousedown', function (event) { event.preventDefault(); });
      document.body.appendChild(panel);
      active.panel = panel;
    }
    panel.textContent = '';
    active.query = query;
    active.index = -1;
    active.items = [];
    rows.forEach(function (row, position) {
      var item = suggestionRow(row, panel.id + '-option-' + position);
      panel.appendChild(item);
      active.items.push(item);
    });
    if (rows.length) {
      var all = element('a', 'search-suggestions-all');
      all.href = '/shop?q=' + encodeURIComponent(query);
      all.appendChild(element('span', '', 'See all results for'));
      all.appendChild(element('span', 'search-suggestions-query', '"' + query + '"'));
      panel.appendChild(all);
    } else {
      var empty = element('p', 'search-suggestions-empty');
      empty.appendChild(element('span', '', 'No products found for'));
      empty.appendChild(element('span', 'search-suggestions-query', '"' + query + '"'));
      panel.appendChild(empty);
    }
    input.setAttribute('aria-expanded', 'true');
    place();
  }

  function mark(items, position, input) {
    items.forEach(function (item, i) {
      var selected = i === position;
      item.setAttribute('data-active', selected ? 'true' : 'false');
      item.setAttribute('aria-selected', selected ? 'true' : 'false');
    });
    input.setAttribute('aria-activedescendant', position >= 0 ? items[position].id : '');
  }

  function onInput(event) {
    var input = event.target;
    var query = String(input.value || '').trim();
    if (query.length < MIN_QUERY) {
      if (active && active.input === input) close();
      return;
    }
    load().then(function (rows) {
      if (String(input.value || '').trim() !== query) return;
      render(input, query, suggest(rows, query));
    });
  }

  function onKeydown(event) {
    if (!active) return;
    var items = active.items;
    if (event.key === 'Escape') { close(); return; }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!items.length) return;
      event.preventDefault();
      var step = event.key === 'ArrowDown' ? 1 : -1;
      active.index = (active.index + step + items.length) % items.length;
      mark(items, active.index, active.input);
      return;
    }
    if (event.key === 'Enter' && active.index >= 0 && items[active.index]) {
      event.preventDefault();
      window.location.href = items[active.index].getAttribute('href');
    }
  }

  function attach(input) {
    if (input.dataset.searchSuggestions === 'ready') return;
    input.dataset.searchSuggestions = 'ready';
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-expanded', 'false');
    input.addEventListener('input', onInput);
    input.addEventListener('keydown', onKeydown);
    input.addEventListener('blur', function () { setTimeout(close, 120); });
    var form = input.closest('form');
    if (form) form.addEventListener('submit', close);
  }

  function scan() {
    Array.prototype.forEach.call(document.querySelectorAll('form.search-form input'), attach);
  }

  var queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    setTimeout(function () { queued = false; scan(); }, 0);
  }

  scan();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scan);
  new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });

  document.addEventListener('mousedown', function (event) {
    if (!active) return;
    var target = event.target;
    if (active.panel.contains(target) || target === active.input) return;
    close();
  });
  window.addEventListener('scroll', place, true);
  window.addEventListener('resize', place);
})();
