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
  };
  function num(v, d, lo, hi) { var n = Number(v); return isFinite(n) && v !== '' && v !== null && v !== undefined ? Math.min(hi, Math.max(lo, n)) : d; }
  function resolve(settings, key) {
    settings = settings || {};
    var d = DEFAULTS[key]; if (!d) return null;
    var hp = settings.home_products || {}, hero = settings.hero_slider || {};
    var legacy = key === 'hero' ? { enabled: hero.autoplay, seconds: hero.seconds } : key === 'featured_products' ? hp.product_autoplay : key === 'home_categories' || key === 'top_categories' ? hp.category_autoplay : null;
    var s = Object.assign({}, legacy || {}, ((settings.slider_settings || {})[key]) || {});
    return { enabled: s.enabled !== false, seconds: num(s.seconds, d.seconds, 1, 60), transition_ms: num(s.transition_ms, d.transition_ms, 0, 5000), manual: s.manual !== false };
  }
  var api = { DEFAULTS: DEFAULTS, resolve: resolve, get: function (key) { return resolve(root.CaptainMarineCatalog && root.CaptainMarineCatalog.settings, key); } };
  root.CMSliders = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
