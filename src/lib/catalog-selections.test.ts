import { expect, it } from 'vitest';
import { anchorProducts, anchorSetupProducts, topCategories } from './catalog-selections';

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

import { describe } from 'vitest';
import { anchorProducts as anchorAuto, defaultSetupCategoryIds } from './catalog-selections';
describe('anchor setup family default', () => {
  const cats = [{ id: 'el' }, { id: 'bat', parent_id: 'el' }, { id: 'horn', parent_id: 'el' }, { id: 'deck' }, { id: 'cleat', parent_id: 'deck' }];
  const first = { id: 'p1', category_id: 'bat' };
  const products = [first, { id: 'p2', category_id: 'horn' }, { id: 'p3', category_id: 'bat' }, { id: 'p4', category_id: 'cleat' }];

  it('shows every product of the main category subcategories when nothing is chosen', () => {
    expect(anchorAuto(first, products, cats).map(p => p.id)).toEqual(['p2', 'p3']);
  });
  it('keeps manual choices when the owner picks some', () => {
    expect(anchorAuto({ ...first, setup_category_ids: ['cleat'] }, products, cats).map(p => p.id)).toEqual(['p4']);
  });
  it('prefills the admin picker with sibling subcategories', () => {
    expect(defaultSetupCategoryIds(first, cats)).toEqual(['bat', 'horn']);
  });
  it('View All includes all 30 sibling accessories, not only Anchors or the slider limit', () => {
    const accessories = Array.from({ length: 30 }, (_, i) => ({ id: `accessory-${i}`, category_id: i % 2 ? 'horn' : 'bat' }));
    expect(anchorSetupProducts('p1', [first, ...accessories, { id: 'unrelated', category_id: 'cleat' }], cats).map(p => p.id)).toEqual(accessories.map(p => p.id));
  });
  it('View All combines every manually selected category and product', () => {
    expect(anchorSetupProducts('p1', [{ ...first, setup_category_ids: ['cleat'], setup_product_ids: ['p2'] }, ...products.slice(1)], cats).map(p => p.id)).toEqual(['p2', 'p4']);
  });
  it('View All with an unknown source never shows unrelated products', () => {
    expect(anchorSetupProducts('missing', products, cats)).toEqual([]);
  });
});

import {relatedProducts,relatedSetupProducts,catalogPriceCeiling} from './catalog-selections';
it('related products use the exact subcategory, not sibling categories',()=>{const ps=[{id:'a',category_id:'sub'},{id:'b',category_id:'sub'},{id:'c',category_id:'deep'}];expect(relatedProducts(ps[0],ps,categories).map(p=>p.id)).toEqual(['b']);expect(relatedSetupProducts('a',ps,categories).map(p=>p.id)).toEqual(['b']);});
it('manual related selections are shared by rail and full list',()=>{const ps=[{id:'a',category_id:'sub',related_category_ids:['other']},{id:'b',category_id:'other'},{id:'c',category_id:'sub'}];expect(relatedSetupProducts('a',ps,categories).map(p=>p.id)).toEqual(['b']);});
it('price ceiling automatically includes products above AED 100000',()=>{expect(catalogPriceCeiling([{price:150025.5},{price:100}])).toBe(150050);expect(catalogPriceCeiling([{price:58895.25}])).toBe(58900);});
