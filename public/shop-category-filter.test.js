import { test } from 'node:test';
import assert from 'node:assert/strict';
import { categoryRoots, categoryProducts, catalogFilterIndex, brandCounts } from './shop-category-filter.js';

const categories = [{id:'engines'}, {id:'outboards',parent_id:'engines'}, {id:'parts',parent_id:'outboards'}, {id:'lighting'}];
const products = [{id:'motor',category_id:'outboards'}, {id:'spare',category_ids:['parts']}, {id:'lamp',category_id:'lighting'}];
test('collapsed tree contains only main categories', () => {
  assert.deepEqual(categoryRoots(categories).map(c => c.id), ['engines','lighting']);
});
test('main category includes all descendant products exactly once', () => {
  assert.deepEqual(categoryProducts(products,categories,'engines').map(p => p.id), ['motor','spare']);
});
test('subcategory excludes products outside its branch', () => {
  assert.deepEqual(categoryProducts(products,categories,'parts').map(p => p.id), ['spare']);
});
test('All restores the complete product list', () => {
  assert.deepEqual(categoryProducts(products,categories,''), products);
});
test('indexed parent count includes descendants once even with multiple assignments', () => {
  const index = catalogFilterIndex([...products,{id:'both',category_id:'outboards',category_ids:['parts','engines']}],categories);
  assert.equal(index.counts.get('engines'),3);
  assert.equal(index.counts.get('parts'),2);
  assert.equal(index.counts.get('lighting'),1);
});
test('brand counts retain distinct selectable brands', () => {
  assert.deepEqual([...brandCounts([{brand:'Sierra'},{brand:'Sierra'},{brand:'Rule'}])], [['Sierra',2],['Rule',1]]);
});