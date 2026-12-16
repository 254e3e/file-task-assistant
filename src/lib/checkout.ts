import { attributeLabelMap } from './product-attributes';
import { z } from 'zod';
import bundled from '@/legacy/db.json';
import { taxTotals } from './tax';
import { resolveCartLine, variationStock } from './product-variations';
import { requiresPriceRequest } from './price-request';
import type { Catalog } from '@/lib/catalog-store';

export type Coupon = { code: string; kind: string; value: number; min_order: number; starts_at: string | null; expires_at: string | null; max_uses: number | null; used_count: number; active: boolean };

/** Returns the discount in AED or an error message explaining why the coupon cannot be used. */
export function couponDiscount(c: Coupon | null | undefined, subtotal: number, now = new Date()): { discount: number } | { error: string } {
  if (!c || !c.active) return { error: 'This coupon code is not valid.' };
  if (c.starts_at && new Date(c.starts_at) > now) return { error: 'This coupon is not active yet.' };
  if (c.expires_at && new Date(c.expires_at) < now) return { error: 'This coupon has expired.' };
  if (c.max_uses != null && c.used_count >= c.max_uses) return { error: 'This coupon has reached its usage limit.' };
  if (subtotal < Number(c.min_order || 0)) return { error: `This coupon needs a minimum order of AED ${Number(c.min_order).toLocaleString('en-US')}.` };
  const raw = c.kind === 'percent' ? subtotal * Number(c.value) / 100 : Number(c.value);
  return { discount: Math.round(Math.min(raw, subtotal) * 100) / 100 };
}

const address = z.object({
  first_name: z.string().trim().min(1).max(60), last_name: z.string().trim().min(1).max(60),
  country: z.string().trim().min(2).max(100), address: z.string().trim().min(4).max(400),
  apartment: z.string().trim().max(200).default(''), city: z.string().trim().min(2).max(100),
  state: z.string().trim().max(100).default(''),
});
export const isUaeCountry = (c: string) => /^(ae|uae|united arab emirates|u\.a\.e\.?)$/i.test(c.trim());
export const checkoutSchema = z.object({
  submission_id: z.string().guid(),
  billing: address.extend({ company: z.string().trim().max(150).default(''),
    phone: z.string().trim().min(6).max(30).regex(/^[+\d\s()-]+$/), email: z.string().trim().email().max(200) }),
  shipping_address: address.optional(), shipping_method: z.enum(['pickup', 'delivery', 'international']),
  payment_method: z.literal('cod'), notes: z.string().trim().max(1000).default(''),
  coupon_code: z.string().trim().max(40).default(''),
  items: z.array(z.object({ id: z.string().min(1).max(100), qty: z.number().int().min(1).max(999) })).min(1).max(100),
});
export function calculateOrder(input: z.infer<typeof checkoutSchema>, db: Pick<Catalog, 'products' | 'site_settings'> = bundled as any, coupon?: Coupon | null) {
  // UAE Delivery is only for UAE addresses; other countries need the international quotation.
  const destination = (input.shipping_address ?? input.billing).country;
  const inUae = isUaeCountry(destination);
  if (input.shipping_method === 'delivery' && !inUae) throw new Error('UAE Delivery is only available for addresses in the United Arab Emirates. Please choose International Shipping.');
  if (input.shipping_method === 'international' && inUae) throw new Error('International Shipping is for addresses outside the United Arab Emirates. Please choose UAE Delivery or Store Pickup.');
  const products = new Map(db.products.map((product: any) => [product.id, product]));
  const labels = attributeLabelMap(db.site_settings as any);
  const perVariation = new Map<string, number>();
  for (const line of input.items) perVariation.set(line.id, (perVariation.get(line.id) ?? 0) + line.qty);
  const items = input.items.map(line => {
    const resolved = resolveCartLine(products as Map<string, any>, line.id, labels);
    if (resolved && 'needsOption' in resolved) throw new Error(`Please choose an option for ${resolved.name} on its product page.`);
    const product = resolved?.product as any;
    const v = resolved?.variation;
    if (!resolved || !product || product.stock === 'out' || (v && variationStock(v) === 'out')) throw new Error('A selected product is unavailable.');
    if (requiresPriceRequest(product, resolved.price)) throw new Error(`Please request a price for ${product.name}; this product cannot be ordered online yet.`);
    // Tracked product stock is shared by all of its cart lines, so compare the combined quantity.
    const productQty = input.items.reduce((n, l) => n + (String(l.id).split('::')[0] === product.id ? l.qty : 0), 0);
    if (product.stock_quantity != null && product.stock_quantity < productQty) throw new Error(`Insufficient stock: only ${product.stock_quantity} of ${product.name} ${product.stock_quantity === 1 ? 'is' : 'are'} available.`);
    if (v?.manage_stock && v.stock_qty != null && v.stock_qty < (perVariation.get(line.id) ?? line.qty)) throw new Error(`Only ${v.stock_qty} of ${resolved.name} ${v.stock_qty === 1 ? 'is' : 'are'} available.`);
    // The order line keeps the parent product id so stock and history stay linked; the chosen option travels with it.
    return { id: product.id, name: resolved.name, qty: line.qty, price: resolved.price, image: resolved.image || product.image_url,
      ...(resolved.variation ? { variation_id: resolved.variation.id, variation: resolved.name.slice(String(product.name).length + 3), sku: resolved.sku } : {}) };
  });
  const config = db.site_settings.find((setting: any) => setting.key === 'shipping')?.['value'] as Record<string, unknown> | undefined;
  const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);
  let discount = 0;
  if (input.coupon_code) {
    const r = couponDiscount(coupon, subtotal);
    if ('error' in r) throw new CouponError(r.error);
    discount = r.discount;
  }
  const fee = Number(config?.['delivery_fee'] ?? 35), free = Number(config?.['free_delivery_threshold'] ?? 1000);
  if (input.shipping_method === 'delivery' && config?.['delivery_enabled'] === false) throw new Error('UAE Delivery is currently unavailable. Please choose another shipping method.');
  if (input.shipping_method === 'pickup' && config?.['pickup_enabled'] === false) throw new Error('Store Pickup is currently unavailable. Please choose another shipping method.');
  if (input.shipping_method === 'international' && config?.['international_enabled'] === false) throw new Error('International Shipping is currently unavailable. Please contact us for delivery options.');
  const shipping_fee = input.shipping_method === 'delivery' && (config?.['free_delivery_enabled'] === false || subtotal < free) ? fee : input.shipping_method === 'pickup' ? Number(config?.['pickup_fee'] ?? 0) : 0;
  const {vat_rate,vat_amount,total}=taxTotals(subtotal-discount+shipping_fee,Number(config?.['vat_rate']??5),config?.['tax_enabled']!==false,config?.['tax_inclusive']===true);
  const shipping = input.shipping_address ?? input.billing;
  return { submission_id: input.submission_id, billing: input.billing, shipping_address: shipping,
    customer_name: `${shipping.first_name} ${shipping.last_name}`, items,
    shipping_method: input.shipping_method, shipping_label: String(config?.[`${input.shipping_method}_label`] ?? input.shipping_method),
    payment_method: input.payment_method, notes: input.notes, subtotal, shipping_fee, vat_rate, vat_amount,
    coupon_code: discount ? input.coupon_code.toUpperCase() : '', discount,
    total, quote_required: input.shipping_method === 'international' };
}
export class CouponError extends Error {}
