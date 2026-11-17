(function () {
  'use strict';
  var key = 'captain-marine-language';
  var dictionary = {}, language = 'en', started = false;
  try { language = localStorage.getItem(key) === 'ar-AE' ? 'ar-AE' : 'en'; } catch (_) {}
  var originals = new WeakMap(), attributes = new WeakMap();
  var countryNames = {};
  if (typeof Intl.DisplayNames === 'function') {
    var en = new Intl.DisplayNames(['en'], { type: 'region' });
    var ar = new Intl.DisplayNames(['ar-AE'], { type: 'region' });
    for (var a = 65; a <= 90; a++) for (var b = 65; b <= 90; b++) {
      var code = String.fromCharCode(a, b), name = en.of(code);
      if (name && name !== code) countryNames[name] = ar.of(code);
    }
  }
  function translate(value) {
    if (language === 'en' || typeof value !== 'string') return value;
    var text = value.trim().replace(/\s+/g, ' ');
    var translated = dictionary[text] || countryNames[text];
    if (!translated && text.includes(' | ')) translated = text.split(' | ').map(translate).join(' | ');
    if (!translated) {
      var parts = text.match(/^(.*?)([\s:*.…]+)$/);
      if (parts && dictionary[parts[1]]) translated = dictionary[parts[1]] + parts[2];
    }
    if (!translated) {
      translated = text.replace(/\b(\d+) saved products\b/g, '$1 منتجات محفوظة')
        .replace(/\b(\d+) of (\d+) products\b/g, '$1 من $2 منتجات');
      var phrases = ['Add to Cart', 'Your Order', 'Your ordered', 'Store Pickup', 'UAE Delivery', 'International Shipping', 'Delivery Charge', 'Grand Total', 'Quantity:', 'Fulfilment:', 'VAT (5%)', 'Service / Warranty Request', 'Checkout', 'products', 'reviews', 'Order'];
      phrases.forEach(function (phrase) {
        if (dictionary[phrase]) translated = translated.split(phrase).join(dictionary[phrase]);
      });
    }
    return value.replace(value.trim(), translated || text);
  }
  function excluded(element) {
    return !element || element.closest('script,style,textarea,[contenteditable],.language');
  }
  function textNode(node) {
    if (excluded(node.parentElement)) return;
    var previous = originals.get(node);
    var source = previous && node.nodeValue === previous.output ? previous.source : node.nodeValue;
    var output = translate(source);
    originals.set(node, { source: source, output: output });
    if (node.nodeValue !== output) node.nodeValue = output;
  }
  function element(node) {
    if (node.closest('script,style,[contenteditable],.language')) return;
    var records = attributes.get(node) || {};
    ['placeholder', 'title', 'aria-label', 'alt'].forEach(function (attr) {
      var value = node.getAttribute(attr);
      if (!value) return;
      var previous = records[attr];
      var source = previous && value === previous.output ? previous.source : value;
      var output = translate(source);
      records[attr] = { source: source, output: output };
      if (output !== value) node.setAttribute(attr, output);
    });
    attributes.set(node, records);
  }
  function walk(root) {
    if (root.nodeType === Node.TEXT_NODE) return textNode(root);
    if (root.nodeType !== Node.ELEMENT_NODE && root !== document) return;
    if (root.nodeType === Node.ELEMENT_NODE) element(root);
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    while (walker.nextNode()) {
      if (walker.currentNode.nodeType === Node.TEXT_NODE) textNode(walker.currentNode);
      else element(walker.currentNode);
    }
  }
  window.CaptainMarineLanguage = {
    current: function () { return language; },
    translate: translate,
    select: function (value) {
      var next = value === 'ar-AE' ? 'ar-AE' : 'en';
      try { localStorage.setItem(key, next); } catch (_) {}
      // A fresh React tree avoids changing the archived application's state or hydration contract.
      location.reload();
    },
    start: function () {
      if (started) return;
      started = true;
      requestAnimationFrame(function () { document.documentElement.classList.remove('cm-preparing-images'); });
      document.documentElement.lang = language;
      document.documentElement.dir = language === 'ar-AE' ? 'rtl' : 'ltr';
      var selector = document.querySelector('.language-select');
      if (selector) selector.value = language;
      if (language === 'en') return;
      fetch('/storefront-ar.json').then(function (response) {
        if (!response.ok) throw new Error('Arabic translations could not be loaded');
        return response.json();
      }).then(function (data) {
        dictionary = data;
        walk(document.body);
        document.title = translate(document.title);
        var observer = new MutationObserver(function (mutations) {
          observer.disconnect();
          mutations.forEach(function (mutation) {
            if (mutation.type === 'characterData') textNode(mutation.target);
            else if (mutation.type === 'attributes') element(mutation.target);
            else mutation.addedNodes.forEach(walk);
          });
          document.title = translate(document.title);
          observe();
        });
        function observe() {
          observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'title', 'aria-label', 'alt'] });
        }
        observe();
      }).catch(function (error) { console.error(error); });
    }
  };
})();