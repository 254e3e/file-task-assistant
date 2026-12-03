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
  it('refuses two variations with the same options', () => { expect(() => validateVariations([{ id: 'a', regular_price: 10, price: 9.5, attributes: [{ name: 'Size', value: 'S' }] }, { id: 'b', regular_price: 12, price: 11.4, attributes: [{ name: 'size', value: 's' }] }])).toThrow(/same options/); });
  it('refuses a sale price above the regular price', () => { expect(() => validateVariations([{ id: 'a', regular_price: 10, price: 11, attributes: [{ name: 'Size', value: 'S' }] }])).toThrow(/higher/); });
});
