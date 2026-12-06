import { storedVariations } from './product-variations';

/** Changes tracked variation quantities by `sign` × wanted (−1 after an order, +1 when it is cancelled). Best effort. */
export async function adjustVariationStock(db: any, byProduct: Map<string, Map<string, number>>, sign: 1 | -1, catalog?: { products: Record<string, any>[] }) {
  for (const [productId, wanted] of byProduct) {
    try {
      const stored = await db.from('catalog_items').select('data').eq('kind', 'products').eq('id', productId).maybeSingle();
      const product = stored.data?.data ?? catalog?.products.find(p => p['id'] === productId);
      if (!product || !Array.isArray(product['variations'])) continue;
      const tracked = storedVariations(product);
      if (!tracked.some(v => v.manage_stock && wanted.has(v.id))) continue;
      const variations = product['variations'].map((raw: any, i: number) => {
        const v = tracked.find(t => t.id === String(raw?.id ?? `v${i + 1}`));
        return v?.manage_stock && wanted.has(v.id) ? { ...raw, stock_qty: Math.max(0, (v.stock_qty ?? 0) + sign * (wanted.get(v.id) ?? 0)) } : raw;
      });
      await db.from('catalog_items').upsert({ kind: 'products', id: productId, data: { ...product, variations }, updated_at: new Date().toISOString() });
    } catch (error) { console.error('Variation stock update failed', productId, error); }
  }
  (await import('./catalog-store')).invalidateCatalog();
}

/** After an order is saved, lowers tracked variation quantities. Best effort: the order is never undone here. */
export async function reduceVariationStock(db: any, catalog: { products: Record<string, any>[] }, items: { id: string; qty: number; variation_id?: string }[]) {
  const byProduct = new Map<string, Map<string, number>>();
  for (const it of items) if (it.variation_id) { const m = byProduct.get(it.id) ?? new Map<string, number>(); m.set(it.variation_id, (m.get(it.variation_id) ?? 0) + it.qty); byProduct.set(it.id, m); }
  await adjustVariationStock(db, byProduct, -1, catalog);
}
