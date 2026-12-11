import { z } from 'zod';

/** One purchasable option of a variable product. `price` is what the customer pays (sale price, or the regular
 * price when there is no sale). Legacy imports used {attribute, option}; missing new fields read as defaults. */
export type Variation = {
  id: string; sku: string; regular_price: number; price: number; stock: 'in' | 'low' | 'out';
  attributes: { name: string; value: string }[];
  image_url: string; enabled: boolean; manage_stock: boolean; stock_qty: number | null;
};
export type ProductAttribute = { id: string; name: string; values: string[]; variation: boolean };
export type ProductType = 'simple' | 'variable';
export const VARIATION_SEPARATOR = '::';
export const MAX_VARIATIONS = 200;

const money = z.coerce.number().min(0).max(100000000).transform(n => Math.round(n * 100) / 100);
const safeImage = z.string().trim().max(1000).refine(v => v === '' || /^\/(?!\/)/.test(v) || /^https:\/\//.test(v), 'Use an uploaded image for each variation.').default('');
const variationSchema = z.object({
  id: z.coerce.string().trim().min(1).max(60).regex(/^[\w-]+$/, 'Variation ids may use letters, numbers and dashes only.'),
  sku: z.string().trim().max(120).default(''),
  regular_price: money,
  price: z.union([z.literal(''), z.null(), money]).optional(),
  stock: z.enum(['in', 'low', 'out']).default('in'),
  attributes: z.array(z.object({ name: z.string().trim().min(1).max(80), value: z.string().trim().min(1).max(120) })).min(1).max(5),
  image_url: safeImage,
  enabled: z.boolean().default(true),
  manage_stock: z.boolean().default(false),
  stock_qty: z.union([z.literal(''), z.null(), z.coerce.number().int().min(0).max(1000000)]).optional(),
});

/** Stored type: products marked simple keep their saved variations but sell as simple products. */
export const productType = (product: Record<string, any> | null | undefined): ProductType =>
  product?.['product_type'] === 'simple' ? 'simple' : product?.['product_type'] === 'variable' || (Array.isArray(product?.['variations']) && product!['variations'].length) ? 'variable' : 'simple';

/** Reads stored variations in either the current or the legacy shape, including disabled ones. Never throws. */
export function storedVariations(product: Record<string, any> | undefined | null): Variation[] {
  const raw = Array.isArray(product?.['variations']) ? product!['variations'] : [];
  return raw.map((v: any, index: number) => {
    const attributes = Array.isArray(v?.attributes) && v.attributes.length ? v.attributes : v?.attribute ? [{ name: v.attribute, value: v.option }] : [];
    const regular = Number(v?.regular_price ?? v?.price ?? 0), price = v?.price === '' || v?.price == null ? regular : Number(v.price);
    const qty = v?.stock_qty === '' || v?.stock_qty == null ? null : Number(v.stock_qty);
    return { id: String(v?.id ?? `v${index + 1}`), sku: String(v?.sku ?? ''), regular_price: regular, price, stock: v?.stock === 'out' || v?.stock === 'low' ? v.stock : 'in',
      attributes: attributes.map((a: any) => ({ name: String(a?.name ?? ''), value: String(a?.value ?? '') })).filter((a: any) => a.name && a.value),
      image_url: typeof v?.image_url === 'string' ? v.image_url : '', enabled: v?.enabled !== false, manage_stock: v?.manage_stock === true, stock_qty: Number.isFinite(qty) ? qty : null } as Variation;
  }).filter((v: Variation) => v.attributes.length);
}

/** Variations that apply to the product as sold: none for simple products. Includes disabled ones (see sellable). */
export function productVariations(product: Record<string, any> | undefined | null): Variation[] {
  return productType(product) === 'simple' ? [] : storedVariations(product);
}

/** Stock a customer sees: tracked quantities decide availability; otherwise the chosen status. */
export function variationStock(v: Pick<Variation, 'stock' | 'manage_stock' | 'stock_qty'>): Variation['stock'] {
  if (v.manage_stock && v.stock_qty != null) return v.stock_qty <= 0 ? 'out' : v.stock === 'low' ? 'low' : 'in';
  return v.stock;
}
export const sellable = (v: Variation) => v.enabled && variationStock(v) !== 'out';

/** Admin save validation: unique ids, unique option combinations and SKUs; sale price may not exceed regular price. */
export function validateVariations(raw: unknown): Variation[] {
  const list = z.array(variationSchema).max(MAX_VARIATIONS, `A product can have up to ${MAX_VARIATIONS} variations.`).parse(raw ?? []);
  const ids = new Set<string>(), combos = new Set<string>(), skus = new Set<string>();
  return list.map(v => {
    const price = v.price === '' || v.price == null ? v.regular_price : v.price;
    const out: Variation = { id: v.id, sku: v.sku, regular_price: v.regular_price, price, stock: v.stock, attributes: v.attributes, image_url: v.image_url, enabled: v.enabled, manage_stock: v.manage_stock, stock_qty: v.manage_stock ? (v.stock_qty === '' || v.stock_qty == null ? 0 : v.stock_qty) : null };
    if (out.price > out.regular_price && out.regular_price > 0) throw new Error(`The sale price of ${variationLabel(out)} cannot be higher than its regular price.`);
    if (ids.has(out.id)) throw new Error('Each variation needs a different id.');
    const combo = comboKey(out.attributes);
    if (combos.has(combo)) throw new Error(`Two variations use the same options (${variationLabel(out)}).`);
    const sku = out.sku.toLowerCase();
    if (sku && skus.has(sku)) throw new Error(`Two variations use the SKU "${out.sku}".`);
    ids.add(out.id); combos.add(combo); if (sku) skus.add(sku);
    return out;
  });
}

const attrSchema = z.object({ id: z.string().trim().max(60).default(''), name: z.string().trim().min(1).max(80), values: z.array(z.string().trim().min(1).max(120)).max(200), variation: z.boolean().default(true) });
/** Validates the product-level variable settings: type, chosen attributes and default selections. */
export function validateVariableSettings(d: Record<string, any>) {
  const product_type: ProductType = d['product_type'] === 'variable' ? 'variable' : d['product_type'] === 'simple' ? 'simple' : productType(d);
  const product_attributes = z.array(attrSchema).max(10).parse(d['product_attributes'] ?? []).map(a => ({ ...a, values: [...new Set(a.values)] }));
  const names = new Set<string>();
  for (const a of product_attributes) { const k = a.name.toLowerCase(); if (names.has(k)) throw new Error(`The attribute "${a.name}" was added twice.`); names.add(k); }
  const defaults = z.array(z.object({ name: z.string().trim().min(1).max(80), value: z.string().trim().min(1).max(120) })).max(10).parse(d['default_attributes'] ?? []);
  const default_attributes = defaults.filter(x => product_attributes.some(a => a.name === x.name && a.values.includes(x.value)) || !product_attributes.length);
  return { product_type, product_attributes, default_attributes };
}

export const comboKey = (attrs: { name: string; value: string }[]) => attrs.map(a => `${a.name.toLowerCase()}=${a.value.toLowerCase()}`).sort().join('|');
/** "Color: Black, Engine Power: 50 HP"; `labels` swaps in customer-facing attribute names (keyed by lower-case name). */
export const variationLabel = (v: Pick<Variation, 'attributes'>, labels?: Map<string, string>) => v.attributes.map(a => `${labels?.get(a.name.toLowerCase()) ?? a.name}: ${a.value}`).join(', ');

/** Every combination of the chosen values, in attribute order (e.g. 50 HP–Black, 50 HP–White, 100 HP–Black…). */
export function combinations(attrs: { name: string; values: string[] }[]): { name: string; value: string }[][] {
  const usable = attrs.filter(a => a.name.trim() && a.values.length);
  if (!usable.length) return [];
  let out: { name: string; value: string }[][] = [[]];
  for (const a of usable) out = out.flatMap(c => a.values.map(v => [...c, { name: a.name.trim(), value: v }]));
  return out;
}

/** Adds missing combinations without touching existing variations; ones that no longer match are kept and reported. */
export function mergeCombinations<T extends { attributes: { name: string; value: string }[] }>(existing: T[], combos: { name: string; value: string }[][], create: (attrs: { name: string; value: string }[]) => T) {
  const have = new Set(existing.map(v => comboKey(v.attributes)));
  const wanted = new Set(combos.map(comboKey));
  const added = combos.filter(c => !have.has(comboKey(c))).map(create);
  const unmatched = existing.filter(v => !wanted.has(comboKey(v.attributes))).length;
  return { rows: [...existing, ...added], added: added.length, unmatched };
}

/** Resolves a cart line id ("product" or "product::variation") to what the customer buys and its server price. */
export function resolveCartLine(products: Map<string, Record<string, any>>, lineId: string, labels?: Map<string, string>) {
  const [productId = '', variationId] = lineId.split(VARIATION_SEPARATOR);
  const product = products.get(productId);
  if (!product) return null;
  const variations = productVariations(product);
  if (!variations.length) return variationId ? null : { product, variation: null, price: Number(product['price']), name: String(product['name']), sku: String(product['sku'] ?? ''), image: String(product['image_url'] ?? '') };
  if (!variationId) return { product, variation: null, needsOption: true as const, price: 0, name: String(product['name']), sku: '', image: '' };
  const variation = variations.find(v => v.id === variationId);
  if (!variation || !variation.enabled) return null;
  return { product, variation, price: variation.price, name: `${product['name']} – ${variationLabel(variation, labels)}`, sku: variation.sku, image: variation.image_url || String(product['image_url'] ?? '') };
}

/** Public copy for the storefront: only enabled variations, without exact stock counts. */
export function publicVariations(product: Record<string, any>) {
  return productVariations(product).filter(v => v.enabled).map(v => ({ id: v.id, sku: v.sku, regular_price: v.regular_price, price: v.price, stock: variationStock(v), attributes: v.attributes, image_url: v.image_url }));
}

/** Variation pictures join the product gallery (after the owner's own pictures, no duplicates), so every variation image is browsable. */
export function variationGallery(product: Record<string, any>): string[] {
  const main = String(product['image_url'] ?? '');
  const own = (Array.isArray(product['gallery_urls']) ? product['gallery_urls'] : []).filter((u: unknown): u is string => typeof u === 'string' && !!u);
  const seen = new Set([main, ...own].filter(Boolean));
  const extra: string[] = [];
  for (const v of storedVariations(product)) if (v.enabled && v.image_url && !seen.has(v.image_url)) { seen.add(v.image_url); extra.push(v.image_url); }
  return [...own, ...extra];
}
