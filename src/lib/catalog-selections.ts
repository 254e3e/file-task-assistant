type Category = { id: string; parent_id?: string | null; top_enabled?: boolean; sort_order?: number; top_order?: number };
type Product = { id: string; category_id?: string; category_ids?: string[]; setup_category_ids?: string[]; setup_product_ids?: string[] };

export function topCategories<T extends Category>(categories: T[]): T[] {
  return categories.filter(c => c.top_enabled ?? Boolean(c.parent_id)).sort((a, b) => (a.top_order ?? a.sort_order ?? 0) - (b.top_order ?? b.sort_order ?? 0));
}

export function anchorProducts<T extends Product>(product: Product | undefined, products: T[], categories: Category[]): T[] {
  if (!product) return [];
  const byId = new Map(categories.map(c => [c.id, c]));
  const direct = new Set(product.setup_product_ids ?? []);
  const chosen = product.setup_category_ids ?? [];
  // Nothing chosen: every subcategory of the product's main category(ies) is its Anchor Setup.
  const selected = new Set(chosen.length || direct.size ? chosen : mainCategoryIds(product, categories));
  const matches = (id: string) => {
    const visited = new Set<string>();
    let current: string | null | undefined = id;
    while (current && !visited.has(current)) {
      if (selected.has(current)) return true;
      visited.add(current);
      current = byId.get(current)?.parent_id;
    }
    return false;
  };
  const seen = new Set<string>();
  return products.filter(p => {
    if (p.id === product.id || seen.has(p.id)) return false;
    const match = direct.has(p.id) || [p.category_id, ...(p.category_ids ?? [])].some(id => id && matches(id));
    if (match) seen.add(p.id);
    return match;
  });
}
export function mainCategoryIds(product: Product, categories: Category[]): string[] {
  const byId = new Map(categories.map(c => [c.id, c]));
  const roots = new Set<string>();
  for (const id of [product.category_id, ...(product.category_ids ?? [])]) {
    const visited = new Set<string>();
    let current = id ? byId.get(id) : undefined;
    while (current?.parent_id && byId.has(current.parent_id) && !visited.has(current.id)) { visited.add(current.id); current = byId.get(current.parent_id); }
    if (current) roots.add(current.id);
  }
  return [...roots];
}

/** The View All page uses the same selection as the rail, without its display limit. */
export function anchorSetupProducts<T extends Product>(sourceId: string, products: T[], categories: Category[]): T[] {
  return anchorProducts(products.find(p => p.id === sourceId), products, categories);
}

/** Subcategories of the product's main category(ies), used to prefill the admin Anchor Setup picker. */
export function defaultSetupCategoryIds(product: Product, categories: Category[]): string[] {
  const roots = mainCategoryIds(product, categories);
  return categories.filter(c => c.parent_id && roots.includes(c.parent_id)).map(c => c.id);
}
