import { describe, expect, it } from 'vitest';
import { resolveBrandAssignments, categoryProductIds } from './brand-assignment';
describe('brand assignment', () => {
  it('recovers all 242 Universal products under renamed GMT with same id', () => {
    const products = Array.from({length:242}, (_,i)=>({id:`p${i}`,brand:'Universal',price:100}));
    const result = resolveBrandAssignments(products,[{id:'brand-universal',name:'GMT'}]);
    expect(result.products.filter(p=>p.brand==='GMT')).toHaveLength(242);
    expect(products[0]?.brand).toBe('Universal'); expect(result.products[0]?.price).toBe(100);
  });
  it('preserves BTS single product after rename and repeated renames', () => {
    expect(resolveBrandAssignments([{id:'p',brand:'BTS'}],[{id:'brand-bts',name:'BSF'}]).products[0]?.brand).toBe('BSF');
    expect(resolveBrandAssignments([{id:'p',brand:'Universal'}],[{id:'b',name:'New',previous_names:['Universal','GMT']}]).products[0]?.brand).toBe('New');
  });
  it('selects descendants, secondary categories and no duplicate products', () => {
    expect(categoryProductIds([{id:'p',category_id:'sub',category_ids:['root']},{id:'other',category_id:'x'}],[{id:'root'},{id:'sub',parent_id:'root'}],'root')).toEqual(['p']);
  });
  it('supports manual move and deselection without changing unrelated product fields', () => {
    const r=resolveBrandAssignments([{id:'p',brand:'A',sku:'CM-00001'},{id:'q',brand:'A'}],[{id:'a',name:'A',excluded_product_ids:['q'],assignment_at:'2'},{id:'b',name:'B',product_ids:['p'],assignment_at:'2'}]);
    expect(r.products).toEqual([{id:'p',brand:'B',sku:'CM-00001'},{id:'q',brand:''}]);
  });
  it('product editor newer selection wins and future brand selection can reassign', () => {
    const p=[{id:'p',brand:'C',brand_assigned_at:'3'}];
    expect(resolveBrandAssignments(p,[{id:'b',name:'B',product_ids:['p'],assignment_at:'2'}]).products[0]?.brand).toBe('C');
    expect(resolveBrandAssignments(p,[{id:'b',name:'B',product_ids:['p'],assignment_at:'4'}]).products[0]?.brand).toBe('B');
  });
  it('current brand name wins over an alias', () => {
    expect(resolveBrandAssignments([{id:'p',brand:'A'}],[{id:'b',name:'B',previous_names:['A']},{id:'a',name:'A'}]).products[0]?.brand).toBe('A');
  });
});
