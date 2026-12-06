import { describe, expect, it } from 'vitest';
import { orderQuantities, stockActionFor } from './order-stock';

describe('stock when an order status changes', () => {
  it('puts stock back the first time an order is cancelled', () => expect(stockActionFor('pending', 'cancelled', 0)).toBe('restore'));
  it('never puts stock back twice for the same order', () => expect(stockActionFor('confirmed', 'cancelled', 1)).toBeNull());
  it('takes stock again when a cancelled order is reopened', () => expect(stockActionFor('cancelled', 'confirmed', 1)).toBe('retake'));
  it('leaves stock alone for other status changes', () => {
    expect(stockActionFor('pending', 'shipped', 0)).toBeNull();
    expect(stockActionFor('cancelled', 'cancelled', 1)).toBeNull();
  });
  it('adds up quantities per product and per option', () => {
    const q = orderQuantities([{ id: 'a', qty: 2 }, { id: 'a', qty: 1, variation_id: 'v1' }, { id: 'b', qty: 0 }]);
    expect(q.products.get('a')).toBe(3);
    expect(q.products.has('b')).toBe(false);
    expect(q.variations.get('a')?.get('v1')).toBe(1);
  });
});
