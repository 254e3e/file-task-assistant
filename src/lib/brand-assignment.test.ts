import { describe, expect, it } from 'vitest';
import { resolveBrandAssignments, categoryProductIds, initialBrandProductIds, sortedBrandNames, matchingBrandNames, productWithBrand } from './brand-assignment';
describe('brand assignment', () => {
  it('sorts all actual brand names, including newly added and selected legacy names', () => {
    expect(sortedBrandNames(['Zodiac', 'beta', ' Alpha', 'Garmin', 'beta'], 'Delta')).toEqual([' Alpha', 'beta', 'Delta', 'Garmin', 'Zodiac']);
  });
  it('searches case-insensitively, supports clearing and reports no matches without losing selection', () => {
    const names = sortedBrandNames(['Zodiac', 'Garmin'], 'Alpha');
    expect(matchingBrandNames(names, ' GAR ')).toEqual(['Garmin']);
    expect(matchingBrandNames(names, 'missing')).toEqual([]);
    expect(matchingBrandNames(names, '')).toEqual(['Alpha', 'Garmin', 'Zodiac']);
  });
  it('moves only the assigned product and preserves every other raw field', () => {
    const p = {id:'p',brand:'A',price:75,stock:'low',variations:[{stock_qty:2}],image_url:'/photo',description:'<p>Original</p>',category_ids:['c'],sku:'CM-00001'};
    const brands = [{id:'a',name:'A',product_ids:['p'],assignment_at:'2026-12-18T10:00:00.000Z'},{id:'b',name:'B'}];
    const moved = productWithBrand(p, 'B', brands, Date.parse('2026-12-18T09:00:00Z'));
    const {brand, brand_assigned_at, ...unchanged} = moved;
    expect(unchanged).toEqual(Object.fromEntries(Object.entries(p).filter(([key])=>key!=='brand')));
    expect(brand).toBe('B'); expect(brand_assigned_at).toBe('2026-12-18T10:00:00.001Z');
    expect(p.brand).toBe('A');
    const result = resolveBrandAssignments([moved,{id:'q',brand:'A'},{id:'r',brand:'C'}], brands).products;
    expect(initialBrandProductIds(result, brands[0]!)).toEqual(['q']);
    expect(initialBrandProductIds(result, brands[1]!)).toEqual(['p']);
  });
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
  it('new brands start empty, existing brand preselects assigned products', () => {
    expect(initialBrandProductIds([{id:'p',brand:''}],{name:''})).toEqual([]);
    expect(initialBrandProductIds([{id:'p',brand:'B'}],{id:'b',name:'B'})).toEqual(['p']);
  });
  it('removed moved products stay unassigned until a newer assignment', () => {
    const brands=[{id:'a',name:'A'},{id:'b',name:'B',product_ids:[],excluded_product_ids:['p'],assignment_at:'3'}];
    expect(resolveBrandAssignments([{id:'p',brand:'A'}],brands).products[0]?.brand).toBe('');
    expect(resolveBrandAssignments([{id:'p',brand:'A',brand_assigned_at:'4'}],brands).products[0]?.brand).toBe('A');
    expect(resolveBrandAssignments([{id:'p',brand:'A'}],[...brands,{id:'c',name:'C',product_ids:['p'],assignment_at:'4'}]).products[0]?.brand).toBe('C');
  });
  it('current brand name wins over an alias', () => {
    expect(resolveBrandAssignments([{id:'p',brand:'A'}],[{id:'b',name:'B',previous_names:['A']},{id:'a',name:'A'}]).products[0]?.brand).toBe('A');
  });
});
