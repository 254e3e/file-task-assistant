import { z } from 'zod';

/** One purchasable option of a variable product. Prices are per variation; legacy imports used {attribute, option}. */
export type Variation = { id: string; sku: string; regular_price: number; price: number; stock: 'in' | 'low' | 'out'; attributes: { name: string; value: string }[] };
export const VARIATION_SEPARATOR = '::';

const money = z.coerce.number().min(0).max(100000000).transform(n => Math.round(n * 100) / 100);
const variationSchema = z.object({
  id: z.coerce.string().trim().min(1).max(60).regex(/^[\w-]+$/, 'Variation ids may use letters, numbers and dashes only.'),
  sku: z.string().trim().max(120).default(''),
  regular_price: money,
  price: money,
  stock: z.enum(['in', 'low', 'out']).default('in'),
  attributes: z.array(z.object({ name: z.string().trim().min(1).max(80), value: z.string().trim().min(1).max(120) })).min(1).max(5),
});

/** Reads stored variations in either the current or the legacy shape. Never throws. */
export function productVariations(product: Record<string, any> | undefined | null): Variation[] {
  const raw = Array.isArray(product?.['variations']) ? product!['variations'] : [];
  return raw.map((v: any, index: number) => {
    const attributes = Array.isArray(v?.attributes) && v.attributes.length ? v.attributes : v?.attribute ? [{ name: v.attribute, value: v.option }] : [];
    const regular = Number(v?.regular_price ?? v?.price ?? 0), price = Number(v?.price ?? regular);
    return { id: String(v?.id ?? `v${index + 1}`), sku: String(v?.sku ?? ''), regular_price: regular, price, stock: v?.stock === 'out' || v?.stock === 'low' ? v.stock : 'in',
      attributes: attributes.map((a: any) => ({ name: String(a?.name ?? ''), value: String(a?.value ?? '') })).filter((a: any) => a.name && a.value) } as Variation;
  }).filter((v: Variation) => v.attributes.length);
}

/** Admin save validation: unique ids and unique option combinations; sale price may not exceed regular price. */
export function validateVariations(raw: unknown): Variation[] {
  const list = z.array(variationSchema).max(200).parse(raw ?? []);
  const ids = new Set<string>(), combos = new Set<string>();
  for (const v of list) {
    if (v.price > v.regular_price && v.regular_price > 0) throw new Error('A variation sale price cannot be higher than its regular price.');
    if (ids.has(v.id)) throw new Error('Each variation needs a different id.');
    const combo = v.attributes.map(a => `${a.name.toLowerCase()}=${a.value.toLowerCase()}`).sort().join('|');
    if (combos.has(combo)) throw new Error(`Two variations use the same options (${variationLabel(v)}).`);
    ids.add(v.id); combos.add(combo);
  }
  return list;
}

export const variationLabel = (v: Pick<Variation, 'attributes'>) => v.attributes.map(a => `${a.name}: ${a.value}`).join(', ');

/** Resolves a cart line id ("product" or "product::variation") to what the customer buys and its server price. */
export function resolveCartLine(products: Map<string, Record<string, any>>, lineId: string) {
  const [productId = '', variationId] = lineId.split(VARIATION_SEPARATOR);
  const product = products.get(productId);
  if (!product) return null;
  const variations = productVariations(product);
  if (!variations.length) return variationId ? null : { product, variation: null, price: Number(product['price']), name: String(product['name']), sku: String(product['sku'] ?? '') };
  if (!variationId) return { product, variation: null, needsOption: true as const, price: 0, name: String(product['name']), sku: '' };
  const variation = variations.find(v => v.id === variationId);
  if (!variation) return null;
  return { product, variation, price: variation.price, name: `${product['name']} – ${variationLabel(variation)}`, sku: variation.sku };
}
