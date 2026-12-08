// Central slider settings (Admin > Slider Settings, site setting `slider_settings`).
// Missing values fall back to the older per-slider settings and the original timings, so nothing changes until saved.
(function (root) {
  var DEFAULTS = {
    hero: { seconds: 5, transition_ms: 620 },
    featured_products: { seconds: 5, transition_ms: 450 },
    home_categories: { seconds: 5, transition_ms: 450 },
    top_categories: { seconds: 5, transition_ms: 450 },
    collections: { seconds: 6, transition_ms: 700 },
    other_rails: { seconds: 4.5, transition_ms: 0 },
    related_products: { seconds: 4.5, transition_ms: 0, limit: 12 },
    anchor_setup: { seconds: 4.5, transition_ms: 0, limit: 12 },
  };
  function num(v, d, lo, hi) { var n = Number(v); return isFinite(n) && v !== '' && v !== null && v !== undefined ? Math.min(hi, Math.max(lo, n)) : d; }
  function resolve(settings, key) {
    settings = settings || {};
    var d = DEFAULTS[key]; if (!d) return null;
    var hp = settings.home_products || {}, hero = settings.hero_slider || {};
    var legacy = key === 'hero' ? { enabled: hero.autoplay, seconds: hero.seconds } : key === 'featured_products' ? hp.product_autoplay : key === 'home_categories' || key === 'top_categories' ? hp.category_autoplay : null;
    var all = settings.slider_settings || {};
    // Product-page sliders started under "Other Product Sliders"; they inherit its saved timing until saved on their own.
    if (key === 'related_products' || key === 'anchor_setup') legacy = all.other_rails || null;
    var s = Object.assign({}, legacy || {}, all[key] || {});
    var out = { enabled: s.enabled !== false, seconds: num(s.seconds, d.seconds, 1, 60), transition_ms: num(s.transition_ms, d.transition_ms, 0, 5000), manual: s.manual !== false };
    if (d.limit) { out.show = (all[key] || {}).show !== false; out.limit = Math.round(num((all[key] || {}).limit, d.limit, 1, 48)); }
    return out;
  }
  var api = { DEFAULTS: DEFAULTS, resolve: resolve, get: function (key) { return resolve(root.CaptainMarineCatalog && root.CaptainMarineCatalog.settings, key); } };
  root.CMSliders = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
