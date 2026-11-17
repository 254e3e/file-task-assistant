(function () {
  var loading = false;
  function load() {
    if (loading || !document.querySelector('.order-success .order-details')) return;
    loading = true;
    var script = document.createElement('script');
    script.src = window.CaptainMarineInvoiceScript;
    script.onerror = function () { loading = false; };
    document.head.appendChild(script);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', load); else load();
  new MutationObserver(load).observe(document.documentElement, { childList: true, subtree: true });
})();