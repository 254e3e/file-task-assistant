(function () {
  'use strict';
  var nativeFetch = window.fetch.bind(window);
  function accepted() { var box = document.getElementById('cm-privacy-accept'); return !!(box && box.checked); }
  function message() { return document.documentElement.lang.indexOf('ar') === 0 ? 'يرجى الموافقة على سياسة الخصوصية قبل تقديم الطلب.' : 'Please accept the Privacy Policy before placing your order.'; }
  function block() {
    var box = document.getElementById('cm-privacy-accept');
    if (box) { box.setCustomValidity(message()); box.reportValidity(); box.focus(); }
  }
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : input && input.url;
    if (url && new URL(url, location.href).pathname === '/api/checkout' && init && typeof init.body === 'string') {
      if (!accepted()) { block(); return Promise.resolve(new Response(JSON.stringify({ message: message() }), { status: 400, headers: { 'Content-Type': 'application/json' } })); }
      var body = JSON.parse(init.body); body.privacy_accepted = true;
      init = Object.assign({}, init, { body: JSON.stringify(body) });
    }
    return nativeFetch(input, init);
  };
  document.addEventListener('click', function (e) {
    if (location.pathname.replace(/\/$/, '') !== '/checkout') return;
    if (e.target.closest && e.target.closest('.checkout-order .commerce-checkout') && !accepted()) { e.preventDefault(); e.stopImmediatePropagation(); block(); }
  }, true);
  document.addEventListener('submit', function (e) {
    if (location.pathname.replace(/\/$/, '') === '/checkout' && e.target.querySelector('[name="first_name"]') && !accepted()) { e.preventDefault(); e.stopImmediatePropagation(); block(); }
  }, true);
  function mount() {
    if (location.pathname.replace(/\/$/, '') !== '/checkout') return;
    var privacy = document.querySelector('.checkout-order .checkout-privacy');
    if (!privacy || document.getElementById('cm-privacy-accept')) return;
    var label = document.createElement('label'); label.className = 'cm-privacy-accept';
    var box = document.createElement('input'); box.type = 'checkbox'; box.id = 'cm-privacy-accept'; box.name = 'privacy_accepted'; box.required = true;
    box.addEventListener('change', function () { box.setCustomValidity(box.checked ? '' : message()); });
    var text = document.createElement('span'); text.textContent = document.documentElement.lang.indexOf('ar') === 0 ? 'لقد قرأت وأوافق على ' : 'I have read and agree to the ';
    var link = document.createElement('a'); link.href = '/privacy-policy'; link.target = '_blank'; link.rel = 'noopener'; link.textContent = document.documentElement.lang.indexOf('ar') === 0 ? 'سياسة الخصوصية' : 'Privacy Policy';
    text.appendChild(link); label.appendChild(box); label.appendChild(text); privacy.after(label);
  }
  new MutationObserver(mount).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', mount); mount();
})();