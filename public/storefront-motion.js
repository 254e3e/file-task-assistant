/* Captain Marine motion helper: products and brand tiles rise into view; header menu items get a stagger index.
   Cards already on screen when the page first appears are left alone so the first view never flashes.
   Positions come from the browser's own visibility reports (IntersectionObserver) instead of measuring every card,
   because measuring between style changes forced the whole page to be laid out again for each card. */
(function () {
  if (!window.matchMedia || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!('IntersectionObserver' in window) || !('MutationObserver' in window)) return;
  var CARDS = '.product-card, .cmb-tile, .brand-tile';
  var armed = new WeakSet();
  var io = new IntersectionObserver(function (entries) {
    var shown = 0;
    entries.forEach(function (entry) {
      var el = entry.target;
      if (!armed.has(el)) {
        // First report for this card: on screen = already painted, leave it; off screen = hide it until it scrolls in.
        if (entry.isIntersecting) { io.unobserve(el); return; }
        armed.add(el); el.classList.add('cm-rise');
        return;
      }
      if (!entry.isIntersecting) return;
      io.unobserve(el);
      reveal(el, Math.min(shown++, 8) * 60);
    });
  }, { rootMargin: '0px 0px -6% 0px', threshold: 0.08 });

  function reveal(el, delay) {
    el.style.setProperty('--cm-delay', delay + 'ms');
    requestAnimationFrame(function () { el.classList.add('cm-risen'); });
    var finish = function () {
      el.classList.remove('cm-rise', 'cm-risen'); el.style.removeProperty('--cm-delay');
      el.removeEventListener('transitionend', onEnd);
    };
    var onEnd = function (e) { if (e.target === el && e.propertyName === 'transform') finish(); };
    el.addEventListener('transitionend', onEnd);
    setTimeout(finish, 1400 + delay);
  }
  function prepare(el) {
    if (el.dataset.cmMotion) return;
    el.dataset.cmMotion = '1';
    io.observe(el);
  }
  function stagger(menu) {
    var items = menu.querySelectorAll('.dropdown-items > *');
    for (var i = 0; i < items.length; i++) items[i].style.setProperty('--cm-i', String(Math.min(i, 24)));
  }
  function scan(root) {
    if (root.nodeType !== 1) return;
    if (root.matches(CARDS)) prepare(root);
    root.querySelectorAll(CARDS).forEach(prepare);
    if (root.matches('.nav-dropdown, .dropdown-items') || root.closest('.nav-dropdown')) stagger(root.closest('.nav-dropdown') || root);
    else root.querySelectorAll('.nav-dropdown').forEach(stagger);
  }
  function start() {
    scan(document.body);
    var roots = new Set(), frame;
    new MutationObserver(function (list) {
      list.forEach(function(m){m.addedNodes.forEach(function(n){if(n.nodeType===1)roots.add(n);});});
      if(frame)return;
      frame=requestAnimationFrame(function(){frame=null;var all=Array.from(roots);roots.clear();all.forEach(function(root){if(root.isConnected&&!all.some(function(other){return other!==root&&other.contains(root);}))scan(root);});});
    }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
