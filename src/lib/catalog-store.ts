// Live catalog = bundled db.json overlaid with admin edits stored in catalog_items.
// A DB row with the same id replaces the bundled row; data._deleted hides it.
import bundled from '@/legacy/db.json';
import { resolveBrandAssignments } from './brand-assignment';
import { reviewTotals } from './product-options';
import { BUSINESS_CONTACT } from './business-contact';
import { invalidateWatermarkCache } from './watermark.server';

export type Row = Record<string, any>;
export type Catalog = { products: Row[]; categories: Row[]; brands: Row[]; site_settings: Row[]; product_reviews: Row[] };
export const CATALOG_KINDS = ['products', 'categories', 'brands', 'site_settings'] as const;
export type CatalogKind = (typeof CATALOG_KINDS)[number];

const keyOf = (kind: string, row: Row) => String(kind === 'site_settings' ? row['key'] : row['id']);

export function mergeCatalog(overrides: { kind: string; id: string; data: Row }[]): Catalog {
  const base = bundled as unknown as Catalog;
  const out: Catalog = { ...base, products: [], categories: [], brands: [], site_settings: [] };
  // The bundled products/brands are the original starter demo: an empty store database must not show them.
  const starterOnly = new Set(['products', 'brands'].filter((k) => !overrides.some((o) => o.kind === k)));
  for (const kind of CATALOG_KINDS) {
    const map = new Map<string, Row>(starterOnly.has(kind) ? [] : base[kind].map((r) => [keyOf(kind, r), r]));
    for (const o of overrides) if (o.kind === kind) map.set(o.id, o.data);
    // The starter contact (sample phone/email) is never shown: without a saved one, the real store contact applies.
    if (kind === 'site_settings' && !overrides.some((o) => o.kind === kind && o.id === 'contact')) {
      const starter = map.get('contact');
      if (starter) map.set('contact', { ...starter, value: { ...(starter['value'] ?? {}), email: BUSINESS_CONTACT.email, whatsapp: BUSINESS_CONTACT.whatsapp, address: BUSINESS_CONTACT.address, phone: BUSINESS_CONTACT.whatsapp, team: '[]' } });
    }
    out[kind] = [...map.values()].filter((r) => !r['_deleted']);
  }
  const assigned = resolveBrandAssignments(out.products, out.brands);
  out.products = assigned.products; out.brands = assigned.brands;
  return out;
}

let cache: { at: number; value: Catalog } | null = null;
let pending: Promise<Catalog> | null = null;
let generation = 0;
let lastGood: Catalog | null = null;
export function invalidateCatalog() { cache = null; pending = null; generation++; invalidateWatermarkCache(); }

/** A host may return fewer than the requested rows; only an empty page means completion. */
export async function readCatalogPages<T>(read: (start: number, end: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const result = await read(rows.length, rows.length + 999);
    if (result.error) throw new Error(result.error.message);
    const page = result.data ?? [];
    if (!page.length) return rows;
    rows.push(...page);
  }
}

function catalogOverrides(rows: { kind: string; id: string; data: unknown }[]) {
  return rows.map(row => {
    if (!row.data || typeof row.data !== 'object' || Array.isArray(row.data)) throw new Error('Invalid catalog record');
    return { ...row, data: row.data as Row };
  });
}

export async function loadCatalog(): Promise<Catalog> {
  if (cache && Date.now() - cache.at < 3000) return cache.value;
  if (pending) return pending;
  const current = generation;
  const operation = readCatalog(current);
  pending = operation;
  try { return await operation; }
  finally { if (pending === operation) pending = null; }
}

async function readCatalog(current: number): Promise<Catalog> {
  try {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const [rows, levels, reviews] = await Promise.all([
      readCatalogPages((start, end) => supabaseAdmin.from('catalog_items').select('kind,id,data').in('kind', [...CATALOG_KINDS]).order('kind').order('id').range(start, end)),
      readCatalogPages((start, end) => supabaseAdmin.from('inventory_levels').select('product_id,quantity,low_threshold').order('product_id').range(start, end)),
      readCatalogPages((start, end) => supabaseAdmin.from('product_reviews').select('id,product_id,customer_name,rating,review_text,created_at').eq('status','approved').order('id').range(start, end)),
    ]);
    const value = mergeCatalog(catalogOverrides(rows));
    const stock=new Map(levels.map(r=>[r.product_id,r]));
    value.product_reviews=reviews.map(r=>({...r,approved:true,status:'approved',content:r.review_text,comment:r.review_text,user_name:r.customer_name}));
    const reviewsByProduct = new Map<string, Row[]>();
    for (const review of value.product_reviews) { const id = String(review['product_id']); const list = reviewsByProduct.get(id) ?? []; list.push(review); reviewsByProduct.set(id, list); }
    value.products=value.products.map(p=>{const level=stock.get(p['id']);const rs=reviewsByProduct.get(String(p['id'])) ?? [];const count=Number(p['manual_review_count']??p['reviews']??0),rating=Number(p['manual_rating']??p['rating']??0);return {...p,manual_review_count:count,manual_rating:rating,...(level?{stock:level.quantity===0?'out':level.quantity<=level.low_threshold?'low':'in',stock_quantity:level.quantity}:{}),...reviewTotals(count,rating,rs.map(r=>({rating:Number(r['rating'])})))};});
    if (generation === current) cache = { at: Date.now(), value };
    lastGood = value;
    return value;
  } catch (e) {
    // Never show the bundled starter (demo) catalog to visitors: keep the last real catalog, else fail visibly.
    console.error('[catalog] live catalog unavailable', e);
    if (lastGood) return lastGood;
    throw new Error('Store catalog is temporarily unavailable');
  }
}

/** Light read for admin writes that only need small kinds (brands, categories, settings): skips products, stock and reviews. */
export async function loadCatalogKinds(kinds: readonly CatalogKind[]): Promise<Catalog> {
  if (cache && Date.now() - cache.at < 3000) return cache.value;
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const rows = await readCatalogPages((start, end) => supabaseAdmin.from('catalog_items').select('kind,id,data').in('kind', [...kinds]).order('kind').order('id').range(start, end));
  const merged = mergeCatalog(catalogOverrides(rows));
  for (const kind of CATALOG_KINDS) if (!kinds.includes(kind)) merged[kind] = [];
  merged.product_reviews = [];
  return merged;
}

export function setting<T = Row>(c: Catalog, key: string): T | undefined {
  return c.site_settings.find((s) => s['key'] === key)?.['value'] as T | undefined;
}
