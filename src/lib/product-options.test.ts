import { expect, it } from 'vitest';
import { productCategories, reviewTotals, validateProductOptions } from './product-options';
it('retains multiple main and subcategory assignments without duplicates', () => expect(productCategories({category_id:'main',category_ids:['main','sub','other']})).toEqual(['main','sub','other']));
it('keeps one hydraulic oil product in both source subcategories', () => {
  expect(productCategories({category_id:'sub-cs-hydraulic-steering-accessories',category_ids:['sub-cs-hydraulic-steering-accessories','sub-lubricants-hydraulic-oils']})).toEqual(['sub-cs-hydraulic-steering-accessories','sub-lubricants-hydraulic-oils']);
});
it('uses the corrected pump-switch assignment instead of the retired catch-all', () => {
  const result = validateProductOptions({id:'p-om-31122',category_id:'sub-pl-pump-switches-accessories',category_ids:['sub-pl-pump-switches-accessories']},[{id:'sub-pl-pump-switches-accessories'}],[]);
  expect(result.category_ids).toEqual(['sub-pl-pump-switches-accessories']);
});
it('adds approved customer reviews to existing review totals', () => expect(reviewTotals(10,4,[{rating:5},{rating:1}])).toEqual({reviews:12,rating:46/12}));
it('does not add nonexistent customer reviews', () => expect(reviewTotals(0,0,[])).toEqual({reviews:0,rating:0}));
it('validates selected setup products and categories', () => {
  expect(validateProductOptions({id:'p1',category_ids:['c1','c2'],setup_product_ids:['p2']},[{id:'c1'},{id:'c2'}],[{id:'p1'},{id:'p2'}]).category_ids).toEqual(['c1','c2']);
  expect(()=>validateProductOptions({id:'p1',category_ids:['c1'],setup_product_ids:['p1']},[{id:'c1'}],[{id:'p1'}])).toThrow();
});
it('rejects negative review counts and ratings above five', () => {
  expect(()=>validateProductOptions({category_id:'c1',manual_review_count:-1},[{id:'c1'}],[])).toThrow();
  expect(()=>validateProductOptions({category_id:'c1',manual_rating:6},[{id:'c1'}],[])).toThrow();
});
it('deduplicates saved anchor relationships', () => {
  const result = validateProductOptions({id:'p1',category_id:'c1',setup_category_ids:['c1','c1'],setup_product_ids:['p2','p2']},[{id:'c1'}],[{id:'p2'}]);
  expect(result.setup_category_ids).toEqual(['c1']);
  expect(result.setup_product_ids).toEqual(['p2']);
});
it('rejects invalid anchor category and product IDs', () => {
  expect(()=>validateProductOptions({category_id:'c1',setup_category_ids:['invalid']},[{id:'c1'}],[])).toThrow();
  expect(()=>validateProductOptions({category_id:'c1',setup_product_ids:['invalid']},[{id:'c1'}],[])).toThrow();
});