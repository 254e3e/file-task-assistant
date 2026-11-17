type Category = { id: string; parent_id?: string | null };
type Product = { category_id: string; category_ids?: string[] };

// Count catalog products, including descendants, once per category ancestry path.
export function categoryProductCounts(categories: Category[], products: Product[]) {
  const parents = new Map(categories.map((c) => [c.id, c.parent_id]));
  const counts = new Map(categories.map((c) => [c.id, 0]));
  for (const product of products) {
    const visited = new Set<string>();
    for (const assigned of [product.category_id, ...(product.category_ids ?? [])]) {
    let id: string | null | undefined = assigned;
    while (id && parents.has(id) && !visited.has(id)) {
      visited.add(id);
      counts.set(id, (counts.get(id) ?? 0) + 1);
      id = parents.get(id);
    }
    }
  }
  return counts;
}