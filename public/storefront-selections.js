// src/lib/catalog-selections.ts
function topCategories(categories) {
  return categories.filter((c) => c.top_enabled ?? Boolean(c.parent_id)).sort((a, b) => (a.top_order ?? a.sort_order ?? 0) - (b.top_order ?? b.sort_order ?? 0));
}
function anchorProducts(product, products, categories) {
  if (!product)
    return [];
  const selected = new Set(product.setup_category_ids ?? []);
  const direct = new Set(product.setup_product_ids ?? []);
  const byId = new Map(categories.map((c) => [c.id, c]));
  const matches = (id) => {
    const visited = new Set;
    let current = id;
    while (current && !visited.has(current)) {
      if (selected.has(current))
        return true;
      visited.add(current);
      current = byId.get(current)?.parent_id;
    }
    return false;
  };
  const seen = new Set;
  return products.filter((p) => {
    if (p.id === product.id || seen.has(p.id))
      return false;
    const match = direct.has(p.id) || [p.category_id, ...p.category_ids ?? []].some((id) => id && matches(id));
    if (match)
      seen.add(p.id);
    return match;
  });
}
export {
  anchorProducts,
  topCategories
};

export function homeProducts(products, categories, section, tab) {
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
  let list = products.filter(p => !selected.size || [p.category_id, ...(p.category_ids || [])].some(matches));
  const source = section.tabs ? tab : section.source;
  if (source === 'featured') {
    const featured = list.filter(p => p.featured);
    // No product marked Featured yet: show the chosen categories' best-rated products so the slider never disappears.
    list = featured.length ? featured : [...list].sort((a,b) => (b.reviews || 0) - (a.reviews || 0));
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
