import { describe, expect, it } from 'vitest';
import { prepareImportedVariations } from '../../selfhost/imports/normalize-variations';

const product = { id: 'p-om-30366', stock: 'out', variations: [
  { id: '30368', sku: '00101', regular_price: 115, price: 115, stock: 'out', attributes: [{ name: 'Length', value: '10 Inch' }] },
  { id: '30369', sku: '00102', regular_price: 135, price: 135, stock: 'out', attributes: [{ name: 'Length', value: '24 Inch' }] },
] };
describe('editable imported variations', () => {
  it('prices each option 5% below its audited source regular price', () => {
    const result = prepareImportedVariations([product], []);
    expect(result.patches[0]?.variations?.map(v => v.price)).toEqual([109.25, 128.25]);
  });
  it('makes source-out-of-stock products and options available in this store', () => {
    const result = prepareImportedVariations([product, { id: 'simple', stock: 'out' }], []);
    expect(result.patches.map(p => p.stock)).toEqual(['in', 'in']);
    expect(result.patches[0]?.variations?.map(v => [v.stock, v.enabled, v.manage_stock])).toEqual([['in', true, false], ['in', true, false]]);
  });
  it('registers every existing option in global and product attributes without replacing variation IDs', () => {
    const result = prepareImportedVariations([product], []);
    expect(result.globals[0]?.terms.map(t => t.name)).toEqual(['10 Inch', '24 Inch']);
    expect(result.patches[0]?.product_attributes?.[0]?.id).toBe(result.globals[0]?.id);
    expect(result.patches[0]?.variations?.map(v => [v.id, v.sku])).toEqual([['30368', '00101'], ['30369', '00102']]);
    expect(prepareImportedVariations([product], result.globals).globals).toEqual(result.globals);
  });
});