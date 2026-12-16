import { describe, expect, it } from 'vitest';
import { calculateOrder, checkoutSchema } from './checkout';
import bundled from '@/legacy/db.json';
const input = { submission_id: '00000000-0000-4000-8000-000000000001', billing: { first_name: 'Test', last_name: 'Customer', country: 'United Arab Emirates', address: 'Test street 123', city: 'Dubai', phone: '501234567', email: 'test@example.com' }, shipping_method: 'pickup', payment_method: 'cod', items: [{ id: 'p-anchor', qty: 1 }] };
describe('checkout submission', () => {
  it('accepts the actual catalog product identifiers', () => { expect(checkoutSchema.parse(input).items[0]?.id).toBe('p-anchor'); });
  it('uses catalog prices instead of a supplied price', () => { expect(calculateOrder(checkoutSchema.parse({ ...input, items: [{ id: 'p-anchor', qty: 2, price: 1 }] })).subtotal).toBe(600); });
  it('preserves the different shipping address', () => { expect(calculateOrder(checkoutSchema.parse({ ...input, shipping_address: { first_name: 'Delivery', last_name: 'Customer', country: 'Bangladesh', address: 'Other street 456', city: 'Dhaka' } })).shipping_address.city).toBe('Dhaka'); });
  const withShipping = (config: Record<string, unknown> = {}) => ({ ...(bundled as any), site_settings: (bundled as any).site_settings.map((s: any) => s.key === 'shipping' ? { ...s, value: { ...s.value, free_delivery_threshold: 1000, ...config } } : s) });
  const orderAt = (subtotal: number, config: Record<string, unknown> = {}) => {
    const catalog = withShipping(config);
    (catalog as any).products = (catalog as any).products.map((p: any) => p.id === 'p-anchor' ? { ...p, price: subtotal } : p);
    return calculateOrder(checkoutSchema.parse({ ...input, shipping_method: 'delivery' }), catalog);
  };
  it('charges configured UAE shipping at AED 500 and AED 999', () => { expect(orderAt(500).shipping_fee).toBe(35); expect(orderAt(999).shipping_fee).toBe(35); });
  it('makes UAE shipping free at exactly AED 1,000 and above', () => { expect(orderAt(1000).shipping_fee).toBe(0); expect(orderAt(1250).shipping_fee).toBe(0); });
  it('can disable threshold-based free UAE shipping', () => { expect(orderAt(1250, { free_delivery_enabled: false }).shipping_fee).toBe(35); });
  it('applies configured threshold and fee values', () => { expect(orderAt(499, { free_delivery_threshold: 400, delivery_fee: 22 }).shipping_fee).toBe(0); expect(orderAt(300, { delivery_fee: 22 }).shipping_fee).toBe(22); });
  it('keeps store pickup free', () => { expect(calculateOrder(checkoutSchema.parse(input)).shipping_fee).toBe(0); });
  it('requires an international delivery quotation', () => { expect(calculateOrder(checkoutSchema.parse({ ...input, shipping_method: 'international', billing: { ...input.billing, country: 'India' } })).quote_required).toBe(true); });
});import { couponDiscount } from './checkout';
const coupon = { code: 'SAVE10', kind: 'percent', value: 10, min_order: 0, starts_at: null, expires_at: null, max_uses: null, used_count: 0, active: true };
describe('coupons', () => {
  it('takes 10% off with a percent coupon', () => { expect(calculateOrder(checkoutSchema.parse({ ...input, coupon_code: 'save10' }), undefined, coupon).discount).toBe(30); });
  it('rejects an expired coupon', () => { expect(couponDiscount({ ...coupon, expires_at: '2020-01-01' }, 300)).toHaveProperty('error'); });
  it('rejects below the minimum order', () => { expect(couponDiscount({ ...coupon, min_order: 500 }, 300)).toHaveProperty('error'); });
  it('never discounts more than the subtotal', () => { expect(couponDiscount({ ...coupon, kind: 'fixed', value: 999 }, 300)).toEqual({ discount: 300 }); });
});
import bundledCatalog from '@/legacy/db.json';
describe('tracked product stock', () => {
  const withStock = (n: number) => ({ ...(bundledCatalog as any), products: (bundledCatalog as any).products.map((p: any) => p.id === 'p-anchor' ? { ...p, stock: 'in', stock_quantity: n } : p) });
  it('accepts an order up to the available quantity', () => { expect(calculateOrder(checkoutSchema.parse({ ...input, items: [{ id: 'p-anchor', qty: 10 }] }), withStock(10)).items[0]?.qty).toBe(10); });
  it('blocks one more than the available quantity', () => { expect(() => calculateOrder(checkoutSchema.parse({ ...input, items: [{ id: 'p-anchor', qty: 11 }] }), withStock(10))).toThrow('only 10'); });
  it('refuses UAE Delivery for an address in India', () => { expect(() => calculateOrder(checkoutSchema.parse({ ...input, shipping_method: 'delivery', billing: { ...input.billing, country: 'India' } }))).toThrow(/only available/); });
  it('refuses International Shipping for a UAE address', () => { expect(() => calculateOrder(checkoutSchema.parse({ ...input, shipping_method: 'international' }))).toThrow(/outside/); });
});
