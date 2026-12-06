/** Decides what happens to reserved stock when an order's status changes.
 * `restored` = how many times this order's stock was already put back minus re-taken (0 or 1). */
export function stockActionFor(previous: string, next: string, restored: number): 'restore' | 'retake' | null {
  if (previous === next) return null;
  if (next === 'cancelled' && restored <= 0) return 'restore';
  if (previous === 'cancelled' && next !== 'cancelled' && restored > 0) return 'retake';
  return null;
}

/** Sums ordered quantities per product (and per variation) from an order's saved lines. */
export function orderQuantities(items: unknown): { products: Map<string, number>; variations: Map<string, Map<string, number>> } {
  const products = new Map<string, number>();
  const variations = new Map<string, Map<string, number>>();
  for (const raw of Array.isArray(items) ? items : []) {
    const id = String((raw as any)?.id ?? ''); const qty = Math.max(0, Math.floor(Number((raw as any)?.qty) || 0));
    if (!id || !qty) continue;
    products.set(id, (products.get(id) ?? 0) + qty);
    const v = (raw as any)?.variation_id;
    if (v) { const m = variations.get(id) ?? new Map<string, number>(); m.set(String(v), (m.get(String(v)) ?? 0) + qty); variations.set(id, m); }
  }
  return { products, variations };
}
