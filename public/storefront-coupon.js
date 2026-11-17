// Coupon box for the archived checkout: validates codes via /api/coupon and adds coupon_code to the order request.
(function () {
  var applied = '';
  var nativeFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    try {
      var url = typeof input === 'string' ? input : input && input.url;
      if (applied && url && /\/api\/checkout$/.test(new URL(url, location.href).pathname) && init && typeof init.body === 'string') {
        var body = JSON.parse(init.body); body.coupon_code = applied; init = Object.assign({}, init, { body: JSON.stringify(body) });
      }
    } catch (e) {}
    return nativeFetch(input, init);
  };
  function cart() { try { return (JSON.parse(localStorage.getItem('gm-cart') || '[]') || []).map(function (l) { return { id: l.id, qty: Number(l.qty || l.quantity || 1) }; }); } catch (e) { return []; } }
  function mount() {
    if (!/^\/checkout\/?$/.test(location.pathname) || document.querySelector('.cm-coupon')) return;
    var btn = Array.prototype.find.call(document.querySelectorAll('button'), function (b) { return /Place Order|Placing order/.test(b.textContent || ''); });
    if (!btn) return;
    var box = document.createElement('div');
    box.className = 'cm-coupon';
    box.innerHTML = '<label for="cm-coupon-input">Coupon code</label><div class="cm-coupon-row"><input id="cm-coupon-input" autocomplete="off" maxlength="40" placeholder="Enter code"/><button type="button">Apply</button></div><p class="cm-coupon-msg" aria-live="polite"></p>';
    btn.parentNode.insertBefore(box, btn);
    var input = box.querySelector('input'), apply = box.querySelector('button'), msg = box.querySelector('.cm-coupon-msg');
    apply.addEventListener('click', function () {
      if (applied) { applied = ''; input.disabled = false; input.value = ''; apply.textContent = 'Apply'; msg.textContent = ''; msg.className = 'cm-coupon-msg'; return; }
      var code = input.value.trim(); if (!code) return;
      apply.disabled = true;
      nativeFetch('/api/coupon', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: code, items: cart() }) })
        .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (r) {
          if (!r.ok) { msg.textContent = r.j.message || 'Invalid code'; msg.className = 'cm-coupon-msg is-error'; return; }
          applied = r.j.code; input.value = r.j.code; input.disabled = true; apply.textContent = 'Remove';
          msg.textContent = r.j.label + ' — you save AED ' + Number(r.j.discount).toFixed(2) + ' (applied when you place the order; VAT is recalculated)';
          msg.className = 'cm-coupon-msg is-ok';
        })
        .catch(function () { msg.textContent = 'Could not check the code. Please try again.'; msg.className = 'cm-coupon-msg is-error'; })
        .finally(function () { apply.disabled = false; });
    });
  }
  new MutationObserver(mount).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', mount);
})();
