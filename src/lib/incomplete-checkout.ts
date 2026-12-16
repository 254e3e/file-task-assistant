import { attributeLabelMap } from './product-attributes';
import { z } from 'zod';
import { taxTotals } from './tax';
import { calculateOrder } from './checkout';
import { resolveCartLine } from './product-variations';
import type { Catalog } from './catalog-store';

const text = (max: number) => z.string().trim().max(max).transform(s => s.replace(/[\u0000-\u001f<>]/g, ''));
export const partialAddress = z.object({ first_name: text(60).optional(), last_name: text(60).optional(), company: text(150).optional(), phone: text(30).optional(), email: text(200).optional(), country: text(100).optional(), address: text(400).optional(), apartment: text(200).optional(), city: text(100).optional(), state: text(100).optional() });
export const incompleteSnapshotSchema = z.object({
  billing: partialAddress.default({}), shipping_address: partialAddress.optional(),
  shipping_method: z.enum(['pickup','delivery','international']).default('pickup'),
  notes: text(1000).default(''), coupon_code: text(40).default(''),
  items: z.array(z.object({ id: z.string().min(1).max(100), qty: z.number().int().min(1).max(999), variation: text(200).optional() })).max(100),
});
export const captureSchema = z.object({ session_id: z.string().guid(), token: z.string().regex(/^[a-f0-9]{64}$/), revision: z.number().int().positive().max(Number.MAX_SAFE_INTEGER), snapshot: incompleteSnapshotSchema });
export type IncompleteSnapshot = z.infer<typeof incompleteSnapshotSchema>;

export function priceSnapshot(input: IncompleteSnapshot, catalog: Pick<Catalog,'products'|'site_settings'>) {
  const products = new Map(catalog.products.map(p => [p['id'], p]));
  const labels = attributeLabelMap(catalog.site_settings as any);
  const items = input.items.map(line => {
    const resolved = resolveCartLine(products, line.id, labels);
    if (!resolved) throw new Error('A selected product is unavailable.');
    const label = resolved.variation ? resolved.name.slice(String(resolved.product['name']).length + 3) : '';
    return { id: line.id, name: resolved.name, qty: line.qty, price: resolved.price, image: resolved.image || resolved.product['image_url'], variation: label || (line.variation ?? '') };
  });
  const config = catalog.site_settings.find(s => s['key']==='shipping')?.['value'];
  if (input.shipping_method === 'delivery' && config?.delivery_enabled === false) throw new Error('UAE Delivery is currently unavailable. Please choose another shipping method.');
  if (input.shipping_method === 'pickup' && config?.pickup_enabled === false) throw new Error('Store Pickup is currently unavailable. Please choose another shipping method.');
  if (input.shipping_method === 'international' && config?.international_enabled === false) throw new Error('International Shipping is currently unavailable. Please contact us for delivery options.');
  const subtotal = Math.round(items.reduce((sum,line) => sum+line.price*line.qty,0)*100)/100;
  const shipping_fee = input.shipping_method==='delivery' && (config?.free_delivery_enabled === false || subtotal<Number(config?.free_delivery_threshold ?? 1000)) ? Number(config?.delivery_fee ?? 35) : input.shipping_method==='pickup' ? Number(config?.pickup_fee ?? 0) : 0;
  const {vat_amount,total}=taxTotals(subtotal+shipping_fee,Number(config?.vat_rate??5),config?.tax_enabled!==false,config?.tax_inclusive===true);
  return { ...input, items, subtotal, shipping_fee, vat_amount, total, quote_required: input.shipping_method==='international' };
}

export function preserveVariations(order: ReturnType<typeof calculateOrder>, snapshot: IncompleteSnapshot) {
  return { ...order, items: order.items.map((line,index) => ({ ...line, variation: (line as { variation?: string }).variation || (snapshot.items[index]?.variation ?? '') })) };
}

export async function checkoutTokenHash(token: string) {
  const bytes = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));
  return [...new Uint8Array(bytes)].map(v=>v.toString(16).padStart(2,'0')).join('');
}