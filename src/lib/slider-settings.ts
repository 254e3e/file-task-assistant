// Admin-side mirror of public/slider-settings.js (keep both in sync): which sliders exist and their effective values.
export const SLIDERS = [
  { key: 'hero', label: 'Homepage Hero Slider', where: 'Big image slider at the top of the homepage', seconds: 5, transition_ms: 620 },
  { key: 'featured_products', label: 'Homepage Product Sliders', where: 'Featured / product sections on the homepage', seconds: 5, transition_ms: 450 },
  { key: 'home_categories', label: 'Homepage Category Slider', where: 'Round category strip on the homepage', seconds: 5, transition_ms: 450 },
  { key: 'top_categories', label: 'Top Categories Sliders', where: 'Subcategory rows under Top Categories on the homepage', seconds: 5, transition_ms: 450 },
  { key: 'collections', label: 'Featured Collections Slider', where: 'Collection banner below Shop By Brand on the homepage', seconds: 6, transition_ms: 700 },
  { key: 'related_products', label: 'Related Products Slider', where: '“Related Products” row on every product page', seconds: 4.5, transition_ms: 0, limit: 12 },
  { key: 'anchor_setup', label: 'Anchor Setup Slider', where: '“Complete Your Anchoring Setup” row on product pages (its products are chosen per product under Anchor Setup)', seconds: 4.5, transition_ms: 0, limit: 12 },
  { key: 'other_rails', label: 'Other Product Sliders', where: 'Any other arrow slider on category and other pages', seconds: 4.5, transition_ms: 0 },
] as const;
export type SliderKey = typeof SLIDERS[number]['key'];
export type SliderConfig = { enabled: boolean; seconds: number; transition_ms: number; manual: boolean; show?: boolean; limit?: number };

const num = (v: unknown, d: number, lo: number, hi: number) => { const n = Number(v); return v !== '' && v != null && Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
export function resolveSlider(settings: Record<string, any>, key: SliderKey): SliderConfig {
  const d = SLIDERS.find(s => s.key === key)!;
  const hp = settings['home_products'] ?? {}, hero = settings['hero_slider'] ?? {};
  const legacy = key === 'hero' ? { enabled: hero.autoplay, seconds: hero.seconds } : key === 'featured_products' ? hp.product_autoplay : key === 'home_categories' || key === 'top_categories' ? hp.category_autoplay : null;
  const all = settings['slider_settings'] ?? {};
  const own = all[key] ?? {};
  const s = { ...((key === 'related_products' || key === 'anchor_setup' ? all['other_rails'] : legacy) ?? {}), ...own };
  const out: SliderConfig = { enabled: s.enabled !== false, seconds: num(s.seconds, d.seconds, 1, 60), transition_ms: num(s.transition_ms, d.transition_ms, 0, 5000), manual: s.manual !== false };
  if ('limit' in d) { out.show = own.show !== false; out.limit = Math.round(num(own.limit, d.limit, 1, 48)); }
  return out;
}
