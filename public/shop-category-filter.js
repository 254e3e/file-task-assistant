// Shared by the imported browser and focused category-filter tests.
export function catalogFilterIndex(products, categories) {
  const byId = new Map(categories.map(c => [c.id, c]));
  const children = new Map();
  const counts = new Map();
  for (const c of categories) {
    const list = children.get(c.parent_id) || [];
    list.push(c); children.set(c.parent_id, list);
  }
  for (const p of products) {
    const seen = new Set();
    for (const id of [p.category_id, ...(p.category_ids || [])]) {
      let current = id;
      while (current && !seen.has(current)) {
        seen.add(current); current = byId.get(current)?.parent_id;
      }
    }
    for (const id of seen) counts.set(id, (counts.get(id) || 0) + 1);
  }
  return { children, counts };
}

export function brandCounts(products) {
  const counts = new Map();
  for (const p of products) if (p.brand) counts.set(p.brand, (counts.get(p.brand) || 0) + 1);
  return counts;
}

export function categoryRoots(categories) {
  const ids = new Set(categories.map(category => category.id));
  return categories.filter(category => !category.parent_id || !ids.has(category.parent_id));
}

export function categoryProducts(products, categories, categoryId) {
  if (!categoryId) return products;
  const ids = new Set([categoryId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const category of categories) {
      if (ids.has(category.parent_id) && !ids.has(category.id)) {
        ids.add(category.id);
        changed = true;
      }
    }
  }
  return products.filter(product => ids.has(product.category_id) || (product.category_ids ?? []).some(id => ids.has(id)));
}