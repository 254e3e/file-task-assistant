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
  const excluded = new Map<string, Set<string>>();
  for (const b of resolved) {
    excluded.set(String(b['id']), new Set((b['excluded_product_ids'] ?? []).map(String)));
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
    if (!chosen) return p;
    const removed = excluded.get(String(chosen['id']))?.has(String(p['id'])) && String(chosen['assignment_at'] ?? '') >= String(p['brand_assigned_at'] ?? '');
    return { ...p, brand: removed ? '' : chosen['name'] };
  }) };
}

export function categoryProductIds(products: Row[], categories: Row[], categoryId: string): string[] {
  const descendants = new Set([categoryId]);
  for (let grew = true; grew;) { grew = false; for (const c of categories) if (descendants.has(String(c['parent_id'])) && !descendants.has(String(c['id']))) { descendants.add(String(c['id'])); grew = true; } }
  return products.filter(p => [p['category_id'], ...(p['category_ids'] ?? [])].some(id => descendants.has(String(id)))).map(p => String(p['id']));
}
