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
