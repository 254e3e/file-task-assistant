// Shared by the imported browser and focused category-filter tests.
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