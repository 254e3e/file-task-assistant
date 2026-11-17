type Category = { id: string; parent_id?: string | null; top_enabled?: boolean; sort_order?: number; top_order?: number };
type Product = { id: string; category_id?: string; category_ids?: string[]; setup_category_ids?: string[]; setup_product_ids?: string[] };

export function topCategories<T extends Category>(categories: T[]): T[] {
  return categories.filter(c => c.top_enabled ?? Boolean(c.parent_id)).sort((a, b) => (a.top_order ?? a.sort_order ?? 0) - (b.top_order ?? b.sort_order ?? 0));
}

export function anchorProducts<T extends Product>(product: Product | undefined, products: T[], categories: Category[]): T[] {
  if (!product) return [];
  const selected = new Set(product.setup_category_ids ?? []);
  const direct = new Set(product.setup_product_ids ?? []);
  const byId = new Map(categories.map(c => [c.id, c]));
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