import { describe, expect, it } from 'vitest';
import { priceRequestSchema, priceRequestMessage, requiresPriceRequest } from './price-request';
import { inquiryType } from './inquiries';
import { calculateOrder, checkoutSchema } from './checkout';
import bundled from '@/legacy/db.json';
const input = { submission_id: '00000000-0000-4000-8000-000000000001', product_id: 'p-anchor', first_name: 'Test', last_name: 'Visitor', email: 'visitor@example.test', phone: '+971501234567', quantity: 2 };
describe('price requests', () => {
  it('zero-price products require a request rather than cart', () => expect(requiresPriceRequest({ price: 0 })).toBe(true));
  it('explicit request mode overrides a positive price', () => expect(requiresPriceRequest({ price: 150, price_on_request: true })).toBe(true));
  it('a positive normal price remains purchasable', () => expect(requiresPriceRequest({ price: 150 })).toBe(false));
  it('uses the selected option price', () => { expect(requiresPriceRequest({ price: 150 }, 0)).toBe(true); expect(requiresPriceRequest({ price: 0 }, 150)).toBe(false); });
  it('rejects invalid email and a quantity of zero', () => { expect(priceRequestSchema.safeParse({ ...input, email: 'invalid' }).success).toBe(false); expect(priceRequestSchema.safeParse({ ...input, quantity: 0 }).success).toBe(false); });
  it('keeps product and quantity in the dedicated price inbox', () => {
    const row = priceRequestMessage(priceRequestSchema.parse(input), { id: 'p-anchor', name: 'Anchor', sku: 'CM-00001', slug: 'anchor' });
    expect(inquiryType(row.subject)).toBe('price'); expect(row.message).toContain('Quantity: 2'); expect(row.message).toContain('SKU: CM-00001'); expect(row.id).toBe(input.submission_id);
  });
  it('server checkout refuses zero-price lines even with a forged cart', () => {
    const catalog = { ...(bundled as any), products: (bundled as any).products.map((p: any) => p.id === 'p-anchor' ? { ...p, price: 0 } : p) };
    const order = checkoutSchema.parse({ submission_id: input.submission_id, billing: { first_name: 'Test', last_name: 'Visitor', country: 'United Arab Emirates', address: 'Test Street 123', city: 'Dubai', phone: '501234567', email: input.email }, shipping_method: 'pickup', payment_method: 'cod', items: [{ id: 'p-anchor', qty: 1 }] });
    expect(() => calculateOrder(order, catalog)).toThrow('cannot be ordered online');
  });
});
import { validatePriceRequestFields } from "./price-request-config";
it("requires a mobile number but allows empty comments",()=>{expect(priceRequestSchema.safeParse({...input,phone:""}).success).toBe(false);expect(priceRequestSchema.safeParse({...input,comments:""}).success).toBe(true);});
it("requires every additional configured field",()=>{const config={fields:[{id:"company",label:"Company",type:"text"}]};expect(()=>validatePriceRequestFields({},config)).toThrow("Enter Company");expect(validatePriceRequestFields({company:"Marine"},config)).toEqual({company:"Marine"});});
