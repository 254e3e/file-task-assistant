import { describe, expect, it } from 'vitest';
import { categoryProductCounts } from './category-counts';

const categories = [{ id: 'main', parent_id: null }, { id: 'sub', parent_id: 'main' }, { id: 'child', parent_id: 'sub' }, { id: 'empty', parent_id: 'main' }];
describe('automatic subcategory product counts', () => {
  it('counts multiple assignments once per shared ancestor', () => {
    const counts = categoryProductCounts(categories, [{category_id:'child',category_ids:['sub','empty']}]);
    expect(counts.get('main')).toBe(1);
    expect(counts.get('sub')).toBe(1);
    expect(counts.get('empty')).toBe(1);
  });
  it('counts all products in the selected subcategory including descendants', () => {
    const counts = categoryProductCounts(categories, [{ category_id: 'sub' }, { category_id: 'sub' }, { category_id: 'child' }]);
    expect(counts.get('sub')).toBe(3);
    expect(counts.get('main')).toBe(3);
  });
  it('shows zero products for a newly added empty subcategory', () => {
    expect(categoryProductCounts(categories, [{ category_id: 'sub' }]).get('empty')).toBe(0);
  });
  it('updates automatically when a product is assigned or removed', () => {
    expect(categoryProductCounts(categories, [{ category_id: 'sub' }]).get('sub')).toBe(1);
    expect(categoryProductCounts(categories, [{ category_id: 'sub' }, { category_id: 'sub' }]).get('sub')).toBe(2);
    expect(categoryProductCounts(categories, []).get('sub')).toBe(0);
  });
});