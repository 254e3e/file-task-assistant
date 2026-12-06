import { orderQuantities, stockActionFor } from './order-stock';
import { adjustVariationStock } from './variation-stock.server';

const RESTORE = 'Order cancelled — stock returned';
const RETAKE = 'Order reopened — stock taken again';

/** Returns or re-takes tracked stock when orders move into or out of "cancelled". Best effort and once per change:
 * stock_movements rows record each step, so repeating the same status change never doubles the stock. */
export async function syncCancelledStock(db: any, before: { id: string; status: string }[], next: string) {
  for (const order of before) {
    try {
      const moves = await db.from('stock_movements').select('reason').eq('order_id', order.id).in('reason', [RESTORE, RETAKE]);
      const restored = (moves.data ?? []).reduce((n: number, m: any) => n + (m.reason === RESTORE ? 1 : -1), 0);
      const action = stockActionFor(order.status, next, restored > 0 ? 1 : 0);
      if (!action) continue;
      const full = await db.from('checkout_orders').select('items').eq('id', order.id).maybeSingle();
      const { products, variations } = orderQuantities(full.data?.items);
      const sign = action === 'restore' ? 1 : -1;
      let wrote = false;
      for (const [productId, qty] of products) {
        const level = await db.from('inventory_levels').select('quantity').eq('product_id', productId).maybeSingle();
        if (!level.data) continue;
        const beforeQty = Number(level.data.quantity) || 0; const afterQty = Math.max(0, beforeQty + sign * qty);
        await db.from('inventory_levels').update({ quantity: afterQty, updated_at: new Date().toISOString() }).eq('product_id', productId);
        await db.from('stock_movements').insert({ product_id: productId, before_quantity: beforeQty, after_quantity: afterQty, reason: action === 'restore' ? RESTORE : RETAKE, order_id: order.id });
        wrote = true;
      }
      if (variations.size) await adjustVariationStock(db, variations, sign);
      // Orders with only untracked lines still get a marker so the next change knows what already happened.
      if (!wrote) await db.from('stock_movements').insert({ product_id: products.keys().next().value ?? 'order', before_quantity: 0, after_quantity: 0, reason: action === 'restore' ? RESTORE : RETAKE, order_id: order.id });
    } catch (error) { console.error('Order stock sync failed', order.id, error); }
  }
}
