type Row = Record<string, any>;
const names = (b: Row): string[] => [String(b['name'] ?? ''), ...(Array.isArray(b['previous_names']) ? b['previous_names'].map(String) : [])].filter(Boolean);
const key = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Resolve legacy name-based links once per catalog, without rewriting product data. */
export function resolveBrandAssignments<T extends Row>(products: T[], brands: Row[]): { products: T[]; brands: Row[] } {
  const labels = new Set(products.map(p => String(p['brand'] ?? '')).filter(Boolean));
  const resolved: Row[] = brands.map(b => ({ ...b, previous_names: [...new Set([...names(b).slice(1), ...[...labels].filter(label => String(b['id']) === `brand-${key(label)}` && label !== b['name'])])] }));
  const byName = new Map<string, Row>();
  for (const b of resolved) for (const n of names(b)) if (!byName.has(n)) byName.set(n, b);
  // Current names always win over another brand's old aliases.
  for (const b of resolved) byName.set(String(b['name']), b);
  const manual = new Map<string, Row>();
  const removals = new Map<string, string>();
  for (const b of resolved) {
    for (const id of b['excluded_product_ids'] ?? []) { const at = String(b['assignment_at'] ?? ''); if (!removals.has(String(id)) || at > (removals.get(String(id)) ?? '')) removals.set(String(id), at); }
    for (const id of b['product_ids'] ?? []) {
      const previous = manual.get(String(id));
      if (!previous || String(b['assignment_at'] ?? '') > String(previous['assignment_at'] ?? '')) manual.set(String(id), b);
    }
  }
  return { brands: resolved, products: products.map(p => {
    const original = byName.get(String(p['brand'] ?? ''));
    const selected = manual.get(String(p['id']));
    const newerProduct = String(p['brand_assigned_at'] ?? '') > String(selected?.['assignment_at'] ?? '');
    const chosen = selected && !newerProduct ? selected : original;
    const removal = removals.get(String(p['id']));
    const removed = removal !== undefined && removal >= String(selected?.['assignment_at'] ?? '') && removal >= String(p['brand_assigned_at'] ?? '');
    if (removed) return { ...p, brand: '' };
    return chosen ? { ...p, brand: chosen['name'] } : p;
  }) };
}

export function categoryProductIds(products: Row[], categories: Row[], categoryId: string): string[] {
  const descendants = new Set([categoryId]);
  for (let grew = true; grew;) { grew = false; for (const c of categories) if (descendants.has(String(c['parent_id'])) && !descendants.has(String(c['id']))) { descendants.add(String(c['id'])); grew = true; } }
  return products.filter(p => [p['category_id'], ...(p['category_ids'] ?? [])].some(id => descendants.has(String(id)))).map(p => String(p['id']));
}

export function initialBrandProductIds(products: Row[], brand: Row): string[] {
  return brand['id'] ? products.filter(p => p['brand'] === brand['name']).map(p => String(p['id'])) : [];
}

const brandCollator = new Intl.Collator('en', { sensitivity: 'base' });
export function sortedBrandNames(brands: string[], selected = ''): string[] {
  return [...new Set([...brands, ...(selected ? [selected] : [])].filter(name => name.trim()))]
    .sort((a, b) => brandCollator.compare(a.trim(), b.trim()) || a.localeCompare(b, 'en'));
}
export function matchingBrandNames(names: string[], search: string): string[] {
  const term = search.trim().toLocaleLowerCase('en');
  return names.filter(name => name.toLocaleLowerCase('en').includes(term));
}

/** Only the assignment changes; never normalize prices, media, stock or rich content. */
export function productWithBrand(product: Row, brand: string, brands: Row[], now = Date.now()): Row {
  const dates = [product['brand_assigned_at'], ...brands.map(b => b['assignment_at'])]
    .map(value => Date.parse(String(value ?? ''))).filter(Number.isFinite);
  return { ...product, brand, brand_assigned_at: new Date(Math.max(now, ...dates.map(date => date + 1))).toISOString() };
}
