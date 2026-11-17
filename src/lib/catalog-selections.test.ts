import { expect, it } from 'vitest';
import { anchorProducts, topCategories } from './catalog-selections';

const categories = [{ id: 'main', parent_id: null }, { id: 'sub', parent_id: 'main' }, { id: 'deep', parent_id: 'sub' }, { id: 'other', parent_id: null }];
const products = [{ id: 'self', category_id: 'main' }, { id: 'anchor', category_id: 'deep' }, { id: 'chain', category_id: 'other' }];
it('features enabled main categories and subcategories in independent homepage order', () => {
  expect(topCategories([{ ...categories[0], id: 'main', top_enabled: true, sort_order: 0, top_order: 2 }, { ...categories[1], id: 'sub', top_enabled: true, sort_order: 8, top_order: 1 }, { id: 'off', top_enabled: false, top_order: 0 }]).map(c => c.id)).toEqual(['sub', 'main']);
});
it('retains old ordering when no independent homepage order was saved', () => {
  expect(topCategories([{ id: 'b', top_enabled: true, sort_order: 2 }, { id: 'a', top_enabled: true, sort_order: 1 }]).map(c => c.id)).toEqual(['a', 'b']);
});
it('includes descendants of selected main categories', () => expect(anchorProducts({ id: 'self', setup_category_ids: ['main'] }, products, categories).map(p => p.id)).toEqual(['anchor']));
it('combines categories and explicit products without duplicates or self references', () => expect(anchorProducts({ id: 'self', setup_category_ids: ['sub'], setup_product_ids: ['anchor', 'chain', 'self'] }, [...products, {id:'anchor',category_id:'deep'}], categories).map(p => p.id)).toEqual(['anchor', 'chain']));
it('handles empty and invalid saved selections without unrelated recommendations', () => {
  expect(anchorProducts({ id: 'self', setup_category_ids: [], setup_product_ids: [] }, products, categories)).toEqual([]);
  expect(anchorProducts({ id: 'self', setup_category_ids: ['missing'], setup_product_ids: ['missing'] }, products, categories)).toEqual([]);
});
it('preserves existing subcategory visibility until explicitly configured without using header-strip flags', () => expect(topCategories([{id:'sub',parent_id:'main'},{id:'main',parent_id:null},{id:'off',parent_id:'main',top_enabled:false}]).map(c=>c.id)).toEqual(['sub']));
