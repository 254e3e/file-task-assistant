(function () {
  'use strict';
  var contact = window.CaptainMarineBusinessContact;
  if (!contact) return;
  function text(el, value) {
    if (!el) return;
    var nodes = Array.from(el.childNodes).filter(function (n) { return n.nodeType === 3 && n.nodeValue.trim(); });
    if (nodes.length) nodes.forEach(function (n, i) { var next = i === 0 ? value : ''; if (n.nodeValue !== next) n.nodeValue = next; });
    else if (!el.children.length && el.textContent !== value) el.textContent = value;
  }
  function apply() {
    document.querySelectorAll('a[href]').forEach(function (a) {
      var href = a.getAttribute('href') || '';
      if (/^mailto:/i.test(href)) {
        var suffix = href.includes('?') ? href.slice(href.indexOf('?')) : '';
        var target = 'mailto:' + contact.email + suffix;
        if (href !== target) a.setAttribute('href', target);
        if (/@/.test(a.textContent)) text(a.querySelector('span:last-child') || a, contact.email);
      }
      if (/^https?:\/\/(?:wa\.me|(?:api\.|web\.)?whatsapp\.com)\//i.test(href)) {
        var old = new URL(href), next = new URL('https://wa.me/' + contact.whatsappDigits);
        if (old.searchParams.has('text')) next.searchParams.set('text', old.searchParams.get('text'));
        if (href !== next.href) a.setAttribute('href', next.href);
        if (/^[☎\s+\d()-]+$/.test(a.textContent)) text(a, contact.whatsapp);
      }
    });
    document.querySelectorAll('.footer-contact p.fc-row:not(:has(.lucide-clock)), .contact-details > div:first-child p, .contact-map p').forEach(function (p) {
      // Only the footer location row, not visiting hours or other footer copy.
      if (p.closest('.footer-contact') && !p.querySelector('.lucide-map-pin') && !/Dubai|Jaddaf|Maritime/.test(p.textContent)) return;
      text(p, contact.address);
      p.classList.add('cm-business-address');
    });
  }
  var timer;
  function schedule() { clearTimeout(timer); timer = setTimeout(apply, 120); }
  document.addEventListener('DOMContentLoaded', schedule);
  new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['href'] });
  schedule();
})();