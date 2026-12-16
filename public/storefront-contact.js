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
        if (contact.email_links_enabled === false) { a.style.display = 'none'; return; }
        var suffix = href.includes('?') ? href.slice(href.indexOf('?')) : '';
        var target = 'mailto:' + contact.email + suffix;
        if (href !== target) a.setAttribute('href', target);
        if (/@/.test(a.textContent)) text(a.querySelector('span:last-child') || a, contact.email);
      }
      if (/^https?:\/\/(?:wa\.me|(?:api\.|web\.)?whatsapp\.com)\//i.test(href)) {
        var old = new URL(href), next = new URL('https://wa.me/' + contact.whatsappDigits);
        if (old.searchParams.has('text')) next.searchParams.set('text', old.searchParams.get('text'));
        else if (contact.whatsapp_greeting) next.searchParams.set('text', contact.whatsapp_greeting);
        if (href !== next.href) a.setAttribute('href', next.href);
        if (/^[☎\s+\d()-]+$/.test(a.textContent)) text(a, contact.whatsapp);
      }
      if (/^tel:/i.test(href) && contact.whatsappDigits) {
        var telTarget = 'tel:+' + contact.whatsappDigits;
        if (href !== telTarget) a.setAttribute('href', telTarget);
        if (/^[☎\s+\d()-]+$/.test(a.textContent)) text(a, contact.whatsapp);
      }
    });
    document.querySelectorAll('section.contact-team').forEach(function (sec) {
      if (!sec.querySelector('.sales-card')) sec.remove();
    });
    document.querySelectorAll('.footer-contact p.fc-row:not(:has(.lucide-clock)), .contact-details > div:first-child p, .contact-map p').forEach(function (p) {
      // Only the footer location row, not visiting hours or other footer copy.
      if (p.closest('.footer-contact') && !p.querySelector('.lucide-map-pin') && !/Dubai|Jaddaf|Maritime/.test(p.textContent)) return;
      text(p, contact.address);
      p.classList.add('cm-business-address');
    });
  }
  // Floating WhatsApp button with an optional small popup; both open the official chat.
  function floating() {
    if (contact.whatsapp_float_enabled === false || !contact.whatsappDigits || document.querySelector('.cm-wa-float') || !document.body) return;
    var url = 'https://wa.me/' + contact.whatsappDigits + (contact.whatsapp_greeting ? '?text=' + encodeURIComponent(contact.whatsapp_greeting) : '');
    var box = document.createElement('div');
    box.className = 'cm-wa-float' + (contact.whatsapp_position === 'left' ? ' is-left' : '');
    var icon = '<svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><path fill="currentColor" d="M16 3a13 13 0 0 0-11.2 19.6L3 29l6.6-1.7A13 13 0 1 0 16 3zm0 23.7c-2 0-3.9-.5-5.6-1.5l-.4-.2-3.9 1 1-3.8-.3-.4A10.7 10.7 0 1 1 16 26.7zm5.9-8c-.3-.2-1.9-1-2.2-1s-.5-.2-.7.2-.8 1-1 1.2-.4.2-.7.1a8.8 8.8 0 0 1-4.4-3.8c-.3-.6.3-.5 1-1.7.1-.2 0-.4 0-.6l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6a1.2 1.2 0 0 0-.9.4 3.7 3.7 0 0 0-1.1 2.7 6.4 6.4 0 0 0 1.3 3.4 14.7 14.7 0 0 0 5.6 5c2.1.9 2.9 1 4 .8a3.4 3.4 0 0 0 2.2-1.6 2.8 2.8 0 0 0 .2-1.6c-.1-.2-.3-.3-.6-.4z"/></svg>';
    var dismissed = false;
    try { dismissed = sessionStorage.getItem('cm-wa-popup') === 'closed'; } catch (e) {}
    if (contact.whatsapp_popup_enabled !== false && contact.whatsapp_popup_message && !dismissed) {
      var pop = document.createElement('div');
      pop.className = 'cm-wa-pop';
      var link = document.createElement('a');
      link.href = url; link.target = '_blank'; link.rel = 'noopener';
      var strong = document.createElement('strong'); strong.textContent = contact.whatsapp_popup_title || 'Captain Marine';
      var msg = document.createElement('span'); msg.textContent = contact.whatsapp_popup_message;
      link.append(strong, msg);
      var close = document.createElement('button');
      close.type = 'button'; close.className = 'cm-wa-close'; close.setAttribute('aria-label', 'Close WhatsApp message'); close.textContent = '×';
      close.addEventListener('click', function () { pop.remove(); try { sessionStorage.setItem('cm-wa-popup', 'closed'); } catch (e) {} });
      pop.append(link, close);
      box.append(pop);
    }
    var btn = document.createElement('a');
    btn.className = 'cm-wa-btn'; btn.href = url; btn.target = '_blank'; btn.rel = 'noopener';
    btn.setAttribute('aria-label', 'Chat with Captain Marine on WhatsApp');
    btn.innerHTML = icon;
    box.append(btn);
    document.body.append(box);
  }
  var timer;
  function schedule() { clearTimeout(timer); timer = setTimeout(function () { apply(); floating(); }, 120); }
  document.addEventListener('DOMContentLoaded', schedule);
  new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['href'] });
  schedule();
})();