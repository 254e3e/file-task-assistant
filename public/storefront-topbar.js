(function () {
  if (typeof document === 'undefined') return;
  var contact = window.CaptainMarineBusinessContact || {};
  var WA = 'https://wa.me/' + contact.whatsappDigits;
  var MAIL = contact.email;
  var waIcon = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.8-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2l-.4-.2Z"/></svg>';
  var mailIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7"/><rect x="2" y="4" width="20" height="16" rx="2"/></svg>';
  var flag = '<svg class="cm-tb-flag" viewBox="0 0 60 30" aria-hidden="true"><clipPath id="cmf"><path d="M0 0v30h60V0z"/></clipPath><g clip-path="url(#cmf)"><path d="M0 0v30h60V0z" fill="#012169"/><path d="M0 0l60 30m0-30L0 30" stroke="#fff" stroke-width="6"/><path d="M0 0l60 30m0-30L0 30" stroke="#C8102E" stroke-width="4"/><path d="M30 0v30M0 15h60" stroke="#fff" stroke-width="10"/><path d="M30 0v30M0 15h60" stroke="#C8102E" stroke-width="6"/></g></svg>';

  function el(cls, tag, html, href) {
    var n = document.createElement(tag);
    n.className = 'cm-tb ' + cls;
    n.innerHTML = html;
    if (href) n.setAttribute('href', href);
    if (cls === 'cm-tb-wa') { n.target = '_blank'; n.rel = 'noopener'; }
    return n;
  }
  function apply() {
    var strip = document.querySelector('.top-strip');
    var inner = strip && strip.querySelector('.top-inner');
    if (!inner) return;
    // Normal path: the server and the header render the finished bar; only the language choice is synced.
    if (inner.hasAttribute('data-cm-topbar')) {
      var select = inner.querySelector('.language-select');
      var lang = window.CaptainMarineLanguage && window.CaptainMarineLanguage.current();
      if (select && lang && select.value !== lang) select.value = lang;
      return;
    }
    // Fallback for an older cached header: add the items once; the phone shipping line is never removed while the bar shows.
    var mobileShipping = document.querySelector('.cm-mobile-hero-shipping');
    if (strip.hidden || strip.style.display === 'none') { if (mobileShipping) mobileShipping.remove(); return; }
    if (inner.querySelector('.cm-tb-wa')) return;
    var langEl = inner.querySelector('.language');
    var items = [
      el('cm-tb-wa', 'a', waIcon + '<span>WhatsApp Us</span>', WA),
      el('cm-tb-mail', 'a', mailIcon + '<span>' + MAIL + '</span>', 'mailto:' + MAIL),
      el('cm-tb-ship', 'span', '<span>' + ((mobileShipping && mobileShipping.textContent) || '⚓ Free shipping on orders above 1,000 AED! ⚓') + '</span>'),
      el('cm-tb-quote', 'a', '<span>Get A Quote</span>', '/get-a-quote')
    ];
    items.forEach(function (n) { inner.insertBefore(n, langEl || null); });
    if (langEl && !langEl.querySelector('.cm-tb-flag')) langEl.insertAdjacentHTML('afterbegin', flag);
    strip.classList.add('cm-topbar-ready');
  }
  // The finished bar's language list is plain HTML, so its change is handled here.
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t && t.matches && t.matches('.top-inner[data-cm-topbar] .language-select') && window.CaptainMarineLanguage) window.CaptainMarineLanguage.select(t.value);
  });
  function start() {
    apply();
    var t;
    new MutationObserver(function () { clearTimeout(t); t = setTimeout(apply, 150); })
      .observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState !== 'loading') start(); else document.addEventListener('DOMContentLoaded', start);
})();
