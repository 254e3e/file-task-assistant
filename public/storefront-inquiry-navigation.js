(function () {
  // Pages the saved storefront router does not know open as full documents.
  var DOCUMENT_PAGES = ['/get-a-quote', '/service-warranty', '/shipping-delivery'];
  // Old addresses still linked from saved page content; open the real page directly.
  var ALIASES = { '/category/electronics-navigation': '/category/navigation', '/contact-us': '/contact' };
  document.addEventListener('click', function (event) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    var link = event.target.closest && event.target.closest('a[href]');
    if (!link || link.target === '_blank' || link.hasAttribute('download')) return;
    var url = new URL(link.href, location.origin);
    var path = url.pathname.replace(/\/+$/, '');
    if (url.origin !== location.origin) return;
    if (ALIASES[path]) { url.pathname = ALIASES[path]; }
    else if (DOCUMENT_PAGES.indexOf(path) === -1) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    location.assign(url.href);
  }, true);
})();
