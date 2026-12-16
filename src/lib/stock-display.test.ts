import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { publicStockQuantity, stockBadgeLabel } from './stock-display';

describe('stock badge quantity', () => {
  it('shows the tracked quantity inside the In Stock badge', () => {
    expect(stockBadgeLabel({ stock: 'in', stock_quantity: 12 })).toBe('12 In Stock');
    expect(stockBadgeLabel({ stock: 'in', stock_quantity: 20 })).toBe('20 In Stock');
  });
  it('keeps the original badge when no quantity is configured or tracking is off', () => {
    expect(stockBadgeLabel({ stock: 'in' })).toBe('In Stock');
    expect(stockBadgeLabel({ stock: 'low' })).toBe('Low Stock');
    expect(publicStockQuantity({ stock: 'in' })).toBeUndefined();
  });
  it('never shows "0 In Stock"', () => {
    expect(stockBadgeLabel({ stock: 'out', stock_quantity: 0 })).toBe('Out of Stock');
    expect(stockBadgeLabel({ stock: 'in', stock_quantity: 0 })).toBe('In Stock');
    expect(publicStockQuantity({ stock_quantity: 0 })).toBeUndefined();
  });
  it('publishes only positive whole quantities and none for variable products', () => {
    expect(publicStockQuantity({ stock_quantity: 12 })).toBe(12);
    expect(publicStockQuantity({ stock_quantity: 7, product_type: 'variable', variations: [{ id: 'v1' }] })).toBeUndefined();
  });
  it('the product page bundle uses the same rule', () => {
    const bundle = readFileSync('public/assets/product._slug-CmCompleteV32.js', 'utf8');
    expect(bundle).toContain('a.stock==="out"?"Out of Stock":a.stock_quantity>0?Math.floor(a.stock_quantity)+" In Stock":a.stock==="low"?"Low Stock":"In Stock"');
  });
});
