import { describe, expect, it } from 'vitest';
import { calculateOrder, checkoutSchema } from './checkout';
import { productVariations, validateVariations } from './product-variations';

const can = { id: 'p-can', name: 'Fuel Jerry Can', slug: 'can', price: 90.25, stock: 'in', image_url: '/c.jpg', variations: [
  { sku: 'SE4500', price: 90.25, option: '5L', attribute: 'Capacity', regular_price: 95 },
  { id: 'v10', sku: 'SE4501', price: 118.75, regular_price: 125, stock: 'in', attributes: [{ name: 'Capacity', value: '10L' }] },
  { id: 'v20', sku: 'SE4502', price: 142.5, regular_price: 150, stock: 'out', attributes: [{ name: 'Capacity', value: '20L' }] },
] };
const simple = { id: 'p-simple', name: 'Cleat', price: 50, stock: 'in', image_url: '/s.jpg' };
const db = { products: [can, simple], site_settings: [] } as any;
const order = (items: { id: string; qty: number }[]) => calculateOrder(checkoutSchema.parse({ submission_id: '00000000-0000-4000-8000-000000000001', billing: { first_name: 'T', last_name: 'C', country: 'United Arab Emirates', address: 'Street 1', city: 'Dubai', phone: '501234567', email: 't@example.com' }, shipping_method: 'pickup', payment_method: 'cod', items }), db);

describe('product variations', () => {
  it('charges the chosen variation price, not the parent price', () => { expect(order([{ id: 'p-can::v10', qty: 2 }]).subtotal).toBe(237.5); });
  it('records the chosen option and its SKU on the order line', () => { expect(order([{ id: 'p-can::v10', qty: 1 }]).items[0]).toMatchObject({ id: 'p-can', variation_id: 'v10', variation: 'Capacity: 10L', sku: 'SE4501' }); });
  it('rejects adding a variable product without choosing an option', () => { expect(() => order([{ id: 'p-can', qty: 1 }])).toThrow(/choose an option/); });
  it('rejects an out-of-stock variation', () => { expect(() => order([{ id: 'p-can::v20', qty: 1 }])).toThrow(/unavailable/); });
  it('rejects an unknown variation', () => { expect(() => order([{ id: 'p-can::nope', qty: 1 }])).toThrow(/unavailable/); });
  it('keeps simple products at their own price', () => { expect(order([{ id: 'p-simple', qty: 1 }]).subtotal).toBe(50); });
  it('reads imported legacy options', () => { expect(productVariations(can)[0]).toMatchObject({ id: 'v1', price: 90.25, regular_price: 95, attributes: [{ name: 'Capacity', value: '5L' }] }); });
  it('keeps comma-containing cooling capacities intact and distinct', () => {
    const options = validateVariations([
      {id:'36623',regular_price:100,price:95,attributes:[{name:'Cooling Capacity',value:'10,700 BTU/h'}]},
      {id:'36624',regular_price:200,price:190,attributes:[{name:'Cooling Capacity',value:'18,200 BTU/h'}]},
    ]);
    expect(options.map(v => v.attributes[0]?.value)).toEqual(['10,700 BTU/h','18,200 BTU/h']);
  });
  it('does not collapse different winch capacities at their thousands separator', () => {
    const options = validateVariations([
      {id:'37408',regular_price:100,price:95,attributes:[{name:'Winch Capacity',value:'1,000 lbs (453 kg)'}]},
      {id:'37409',regular_price:120,price:114,attributes:[{name:'Winch Capacity',value:'1,200 lbs (544 kg)'}]},
    ]);
    expect(options.map(v => v.attributes[0]?.value)).toEqual(['1,000 lbs (453 kg)','1,200 lbs (544 kg)']);
  });
  it('preserves imported unavailable stock with the legacy cart identifier', () => {
    expect(productVariations({variations:[{id:'v1',sku:'03.02.0027',regular_price:32555,price:30927.25,stock:'out',attributes:[{name:'Engine Power',value:'11.8 HP'}]}]} )[0]).toMatchObject({id:'v1',stock:'out',price:30927.25});
  });
  it('refuses two variations with the same options', () => { expect(() => validateVariations([{ id: 'a', regular_price: 10, price: 9.5, attributes: [{ name: 'Size', value: 'S' }] }, { id: 'b', regular_price: 12, price: 11.4, attributes: [{ name: 'size', value: 's' }] }])).toThrow(/same options/); });
  it('refuses a sale price above the regular price', () => { expect(() => validateVariations([{ id: 'a', regular_price: 10, price: 11, attributes: [{ name: 'Size', value: 'S' }] }])).toThrow(/higher/); });
});
