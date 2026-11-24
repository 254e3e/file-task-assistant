import { describe, expect, it } from 'vitest';
import { isProductInTrash, transitionProduct } from './product-trash';
const product = { id: 'pump', name: 'Marine pump', brand: 'OceanPro', category_id: 'sub-pumps', category_ids: ['sub-pumps', 'main'], price: 300, sku: 'PUMP-1', image_url: '/uploads/pump.webp' };
const categories = [{ id: 'main' }, { id: 'sub-pumps' }];
const at = '2026-11-24T06:11:00Z';
describe('product trash lifecycle', () => {
  it('moves multiple selected products to Trash without removing their details', () => {
    const rows = [product, { ...product, id: 'pump-2' }].map(p => transitionProduct(p, 'trash', categories, at));
    expect(rows.map(p => [p.id, isProductInTrash(p), p['brand'], p['category_id']])).toEqual([['pump', true, 'OceanPro', 'sub-pumps'], ['pump-2', true, 'OceanPro', 'sub-pumps']]);
  });
  it('restores the identical brand, main category and subcategory automatically', () => {
    expect(transitionProduct(transitionProduct(product, 'trash', categories, at), 'restore', categories, at)).toEqual(product);
  });
  it('permanent deletion removes product details but keeps a suppression marker for bundled products', () => {
    const deleted = transitionProduct(transitionProduct(product, 'trash', categories, at), 'permanent', categories, at);
    expect(deleted).toEqual({ id: 'pump', _deleted: true, _permanently_deleted: true });
    expect(isProductInTrash(deleted)).toBe(false);
  });
  it('cannot restore permanently deleted products', () => {
    expect(() => transitionProduct({ id: 'pump', _deleted: true, _permanently_deleted: true }, 'restore', categories, at)).toThrow('permanently deleted');
  });
  it('only permits permanent deletion from Trash', () => {
    expect(() => transitionProduct(product, 'permanent', categories, at)).toThrow('Only products in Trash');
  });
  it('stops restoration when an original category is missing instead of moving the product elsewhere', () => {
    expect(() => transitionProduct({ ...product, _deleted: true }, 'restore', [{ id: 'main' }], at)).toThrow('original category or subcategory');
  });
});