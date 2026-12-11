function topCategories(categories) {
  return categories.filter((c) => c.top_enabled ?? Boolean(c.parent_id)).sort((a, b) => (a.top_order ?? a.sort_order ?? 0) - (b.top_order ?? b.sort_order ?? 0));
}
function anchorProducts(product, products, categories) {
  if (!product) return [];
  const byId = new Map(categories.map((c) => [c.id, c]));
  const direct = new Set(product.setup_product_ids ?? []);
  const chosen = product.setup_category_ids ?? [];
  const selected = new Set(chosen.length || direct.size ? chosen : mainCategoryIds(product, categories));
  const matches = (id) => {
    const visited = /* @__PURE__ */ new Set();
    let current = id;
    while (current && !visited.has(current)) {
      if (selected.has(current)) return true;
      visited.add(current);
      current = byId.get(current)?.parent_id;
    }
    return false;
  };
  const seen = /* @__PURE__ */ new Set();
  return products.filter((p) => {
    if (p.hidden || p._deleted || p.id === product.id || seen.has(p.id)) return false;
    const match = direct.has(p.id) || [p.category_id, ...p.category_ids ?? []].some((id) => id && matches(id));
    if (match) seen.add(p.id);
    return match;
  });
}
function mainCategoryIds(product, categories) {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const roots = /* @__PURE__ */ new Set();
  for (const id of [product.category_id, ...product.category_ids ?? []]) {
    const visited = /* @__PURE__ */ new Set();
    let current = id ? byId.get(id) : void 0;
    while (current?.parent_id && byId.has(current.parent_id) && !visited.has(current.id)) {
      visited.add(current.id);
      current = byId.get(current.parent_id);
    }
    if (current) roots.add(current.id);
  }
  return [...roots];
}
function anchorSetupProducts(sourceId, products, categories) {
  return anchorProducts(products.find((p) => p.id === sourceId), products, categories);
}
function defaultSetupCategoryIds(product, categories) {
  const roots = new Set(mainCategoryIds(product, categories));
  const byId = new Map(categories.map((c) => [c.id, c]));
  return categories.filter((c) => {
    if (!c.parent_id) return false;
    let current = c.parent_id;
    const seen = /* @__PURE__ */ new Set();
    while (current && !seen.has(current)) {
      if (roots.has(current)) return true;
      seen.add(current);
      current = byId.get(current)?.parent_id ?? "";
    }
    return false;
  }).map((c) => c.id);
}
function defaultRelatedCategoryIds(product) {
  return [...new Set([product.category_id, ...product.category_ids ?? []].filter((id) => Boolean(id)))];
}
function relatedProducts(product, products, categories) {
  if (!product) return [];
  const selected = product.related_configured || product.related_category_ids?.length || product.related_product_ids?.length ? product.related_category_ids ?? [] : defaultRelatedCategoryIds(product);
  return anchorProducts({ ...product, setup_category_ids: selected, setup_product_ids: product.related_product_ids ?? [] }, products, categories).filter((p) => (product.related_product_ids ?? []).includes(p.id) || [p.category_id, ...p.category_ids ?? []].some((id) => id && selected.includes(id)));
}
function relatedSetupProducts(sourceId, products, categories) {
  return relatedProducts(products.find((p) => p.id === sourceId), products, categories);
}
function catalogPriceCeiling(products) {
  return Math.max(50, Math.ceil(products.reduce((max, p) => Number.isFinite(Number(p.price)) ? Math.max(max, Number(p.price)) : max, 0) / 50) * 50);
}
export {
  anchorProducts,
  anchorSetupProducts,
  catalogPriceCeiling,
  defaultRelatedCategoryIds,
  defaultSetupCategoryIds,
  mainCategoryIds,
  relatedProducts,
  relatedSetupProducts,
  topCategories
};
export function homeProducts(products, categories, section, tab) {
  const source = section.tabs ? tab : section.source;
  const selected = new Set(section.category_ids || []);
  const byId = new Map(categories.map(c => [c.id, c]));
  const matches = id => {
    const visited = new Set();
    while (id && !visited.has(id)) {
      if (selected.has(id)) return true;
      visited.add(id); id = byId.get(id)?.parent_id;
    }
    return false;
  };
  // Manual homepage switches take precedence over legacy category restrictions.
  let list = products.filter(p => source === 'featured' || !selected.size || [p.category_id, ...(p.category_ids || [])].some(matches));
  if (source === 'featured') {
    // Only products switched on for the homepage ("Featured on home page") are shown; none switched on = empty.
    list = list.filter(p => p.featured === true);
  }
  if (source === 'offers') list = list.filter(p => p.old_price);
  if (source === 'best') list = [...list].sort((a,b) => (b.reviews || 0) - (a.reviews || 0));
  if (source === 'new') list = [...list].sort((a,b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
  return list.slice(0, section.count);
}

export function brandOnHome(brand, config = {}) {
  if (typeof brand.show_on_home === 'boolean') return brand.show_on_home;
  return !config.brand_ids?.length || config.brand_ids.includes(brand.id);
}

export function homeBrands(brands, config = {}) {
  return brands.filter(brand => brandOnHome(brand, config))
    .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
    .slice(0, HOME_BRAND_LIMIT);
}

export const HOME_BRAND_LIMIT = 24;
