import { describe, expect, it } from 'vitest';
import { productMetadata, validateProductSeo, suggestProductSeo } from './product-seo';
describe('product SEO data', () => {
  it('retains multiple editable product keywords without duplicates', () => {
    expect(validateProductSeo({search_keywords:['Marine Anchor','Boat Anchor','Marine Anchor']}).search_keywords).toEqual(['Marine Anchor','Boat Anchor']);
  });
  it('uses saved title and description instead of unrelated archive defaults', () => {
    expect(productMetadata({name:'Anchor',seo_title:'Marine Anchor UAE',meta_description:'Buy this anchor in Dubai',image_alt:'Steel boat anchor'})).toEqual({title:'Marine Anchor UAE',description:'Buy this anchor in Dubai',alt:'Steel boat anchor'});
  });
  it('rejects more than 30 product keywords', () => {
    expect(() => validateProductSeo({related_keywords:Array.from({length:31},(_,i)=>`Keyword ${i}`)})).toThrow();
  });
});
it('puts the product focus keyword in the description without inventing facts', () => {
  const result = suggestProductSeo({name:'AAA Stern Light',focus_keyword:'AAA Stern Light',short_description:'12V light with a deck mount.'});
  expect(result.meta_description).toContain('AAA Stern Light');
  expect(result.meta_description).toContain('12V light');
  expect(result.meta_description.length).toBeLessThanOrEqual(160);
  expect(result.search_keywords).toContain('AAA Stern Light');
});
