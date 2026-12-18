import { resolveChrome, validChrome } from '../../../public/storefront-chrome-config.js';
import { watermarkSchema } from '@/lib/watermark';
import { createServerFn } from '@tanstack/react-start';
import { validateVariations, validateVariableSettings, storedVariations } from '@/lib/product-variations';
import { sanitizeProductContent } from '@/lib/product-content';
import { attributesSchema, ATTRIBUTES_SETTING } from '@/lib/product-attributes';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { z } from 'zod';
import { validatePageEdits, safePageUrl, websitePages, type PageKey } from '@/lib/page-content';
import { invalidateCatalog, loadCatalog, loadCatalogKinds } from '@/lib/catalog-store';
import { isImageContent } from '@/lib/image-validation';
import { authorize } from './access';
import { contactSettingsSchema } from '@/lib/business-contact';
import { validateProductOptions } from '@/lib/product-options';
import { validateProductSeo } from '@/lib/product-seo';
import { homeProductsSchema, homeBrandsSchema, homeCollectionsSchema } from '@/lib/home-products';
import { priceRequestConfigSchema } from '@/lib/price-request-config';
import { maintenanceSchema } from '@/lib/maintenance';
import { heroSliderSchema } from '@/lib/hero-slider';
import { HOME_DISPLAY_AREAS, HOME_DISPLAY_FIELD, HOME_DISPLAY_KIND } from '@/lib/homepage-display';
import { productWithBrand } from '@/lib/brand-assignment';

type Ctx = { supabase: any; userId: string; claims: any };
async function staff(context: Ctx, section: string) {
  await authorize(context, section);
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  return { db: supabaseAdmin as any, email: String(context.claims?.email ?? '') };
}
async function ownerAdmin(context: Ctx) { return staff(context,'accounts'); }
async function log(db: any, ctx: Ctx, email: string, action: string, target: string, details: Record<string, unknown> = {}) {
  await db.from('admin_activity').insert({ actor: ctx.userId, actor_email: email, action, target, details });
}

const kind = z.enum(['products', 'categories', 'brands', 'site_settings']);
const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function normalise(k: string, raw: Record<string, any>) {
  const d = { ...raw };
  // Internal markers (e.g. _deleted) and computed stock counts are server-owned, never accepted from a request.
  if (k !== 'site_settings') for (const key of Object.keys(d)) if (key.startsWith('_') || key === 'stock_quantity') delete d[key];
  if (k === 'site_settings') { if (!d['key']) throw new Error('Setting key missing.'); if (String(d['key']).startsWith('page_')) { const page = String(d['key']).slice(5) as PageKey; if (!websitePages[page]) throw new Error('Unknown page.'); const edits = validatePageEdits(d['value']); for (const f of websitePages[page].fields) { const value = edits.values[f.id]; if (value !== undefined && (f.type === 'image' || f.type === 'link') && !safePageUrl(value, f.type === 'image')) throw new Error('Use a secure website link.'); } } return { id: String(d['key']), data: { key: d['key'], value: d['value'], updated_at: new Date().toISOString() } }; }
  if (!String(d['name'] ?? '').trim()) throw new Error('Name is required.');
  d['name'] = String(d['name']).trim().slice(0, 200);
  if (k !== 'brands') d['slug'] = slugify(String(d['slug'] || d['name']));
  if (!d['id']) d['id'] = `${k === 'products' ? 'p' : k === 'categories' ? 'cat' : 'brand'}-${slugify(d['name']).slice(0, 40)}-${crypto.randomUUID().slice(0, 6)}`;
  if (k === 'products') {
    // Product Image Watermark switch: ON unless explicitly switched off.
    d['watermark'] = d['watermark'] !== false;
    Object.assign(d, validateProductSeo(d));
    sanitizeProductContent(d);
    d['price_on_request'] = z.boolean().default(false).parse(d['price_on_request']);
    d['price'] = d['price_on_request'] ? 0 : z.coerce.number().finite().min(0).max(100000000).parse(d['price']);
    d['old_price'] = d['old_price'] === '' || d['old_price'] == null ? null : Number(d['old_price']);
    if (!['in', 'low', 'out'].includes(d['stock'])) d['stock'] = 'in';
    if (!d['category_id']) throw new Error('Choose a category.');
    for (const f of ['gallery_urls', 'video_urls', 'setup_category_ids', 'setup_product_ids']) if (!Array.isArray(d[f])) d[f] = [];
    d['created_at'] ??= new Date().toISOString();
    d['rating'] ??= 0; d['reviews'] ??= 0;
  }
  if (k === 'categories') { d['parent_id'] ||= null; d['sort_order'] = Number(d['sort_order'] ?? 0); d['show_on_home'] = !!d['show_on_home']; if (d['top_enabled'] !== undefined) d['top_enabled'] = z.boolean().parse(d['top_enabled']); if (d['top_order'] !== undefined) d['top_order'] = z.coerce.number().int().min(-1000000).max(1000000).parse(d['top_order']); }
  if (k === 'brands') { d['sort_order'] = Number(d['sort_order'] ?? 0); d['created_at'] ??= new Date().toISOString(); }
  return { id: String(d['id']), data: d };
}

export const changeProductBrand = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ productId: z.string().min(1).max(200), fromBrandId: z.string().min(1).max(200), toBrandId: z.string().min(1).max(200) }).parse(i))
  .handler(async ({ data, context }) => {
    const { db, email } = await staff(context as Ctx, 'brands');
    await authorize(context as Ctx, 'products');
    invalidateCatalog();
    const cat = await loadCatalog();
    const from = cat.brands.find(b => b['id'] === data.fromBrandId);
    const to = cat.brands.find(b => b['id'] === data.toBrandId);
    const product = cat.products.find(p => p['id'] === data.productId);
    if (!from || !to || !product) throw new Error('Product or brand no longer exists. Refresh and try again.');
    if (product['brand'] !== from['name']) throw new Error('This product has already changed brands. Refresh and try again.');
    if (from['id'] === to['id']) throw new Error('Choose a different brand.');
    const stored = await db.from('catalog_items').select('data').eq('kind', 'products').eq('id', data.productId).maybeSingle();
    if (stored.error) throw new Error(stored.error.message);
    const raw = stored.data?.data ?? product;
    if (raw['_deleted']) throw new Error('This product is in Trash.');
    const item = productWithBrand(raw, String(to['name']), cat.brands);
    const result = await db.from('catalog_items').upsert({ kind: 'products', id: data.productId, data: item, updated_at: new Date().toISOString() });
    if (result.error) throw new Error(result.error.message);
    invalidateCatalog();
    await log(db, context as Ctx, email, 'catalog.products.brand', data.productId, { from: from['name'], to: to['name'] });
    return { item: { id: data.productId, brand: item['brand'], brand_assigned_at: item['brand_assigned_at'] } };
  });

export const saveCatalogItem = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((i: unknown) => z.object({ kind, data: z.record(z.string(), z.any()) }).parse(i)).handler(async ({ data, context }) => {
  const { db, email } = await staff(context as Ctx, data.kind === 'site_settings' ? ((String(data.data['key']).startsWith('page_') || data.data['key'] === 'price_request_form') ? 'pages' : String(data.data['key']) === 'shipping' ? 'shipping' : String(data.data['key']) === 'seo' ? 'seo' : (String(data.data['key']) === ATTRIBUTES_SETTING || data.data['key'] === 'watermark') ? 'products' : 'settings') : data.kind);
  // Only product saves need the full catalog (SKU and link checks); brands, categories and settings read just their own small records.
  const cat = data.kind === 'products' ? await loadCatalog() : await loadCatalogKinds(data.kind === 'categories' ? ['categories'] : data.kind === 'site_settings' ? ['site_settings'] : ['brands']);
  if(data.kind==='site_settings' && data.data['key']==='home_products') data.data['value']=homeProductsSchema.parse(data.data['value']);
  if(data.kind==='site_settings' && data.data['key']==='header_footer') { const value=resolveChrome(data.data['value']); if(!validChrome(value)) throw new Error('Add a menu name and a secure https:// or local / link.'); data.data['value']=value; }
  if(data.kind==='site_settings' && data.data['key']==='hero_slider') data.data['value']=heroSliderSchema.parse(data.data['value']);
  if(data.kind==='site_settings' && data.data['key']==='home_brands') data.data['value']=homeBrandsSchema.parse(data.data['value']);
  if(data.kind==='site_settings' && data.data['key']==='price_request_form') data.data['value']=priceRequestConfigSchema.parse(data.data['value']);
  if(data.kind==='site_settings' && data.data['key']==='watermark') data.data['value']=watermarkSchema.parse(data.data['value']);
  if(data.kind==='site_settings' && data.data['key']==='maintenance') data.data['value']=maintenanceSchema.parse(data.data['value']);
  if(data.kind==='site_settings' && data.data['key']==='home_collections') data.data['value']=homeCollectionsSchema.parse(data.data['value']);
  if(data.kind==='site_settings' && data.data['key']===ATTRIBUTES_SETTING) data.data['value']=attributesSchema.parse(data.data['value']);
  if(data.kind==='site_settings' && data.data['key']==='contact') data.data['value']=contactSettingsSchema.parse(data.data['value']);
  if(data.kind==='site_settings' && data.data['key']==='shipping') { const existing=cat.site_settings.find(r=>r['key']==='shipping')?.['value']??{};data.data['value']={...data.data['value'],vat_rate:existing.vat_rate??5,tax_enabled:existing.tax_enabled!==false,tax_inclusive:existing.tax_inclusive===true}; }
  if(data.kind==='site_settings' && data.data['key']==='seo') throw new Error('Use SEO Management to validate SEO settings.');
  const row = normalise(data.kind, data.data);
  if(data.kind==='brands') {
    const previous = cat.brands.find(b => b['id'] === row.id);
    row.data['previous_names'] = [...new Set([...(previous?.['previous_names'] ?? []), ...(previous?.['name'] && previous['name'] !== row.data['name'] ? [previous['name']] : [])])];
    for (const field of ['product_ids', 'excluded_product_ids']) {
      if (data.data[field] !== undefined) row.data[field] = z.array(z.string().min(1).max(200)).max(20000).parse(data.data[field]);
      else if (previous?.[field]) row.data[field] = previous[field];
    }
    row.data['assignment_at'] = data.data['product_ids'] !== undefined ? new Date().toISOString() : previous?.['assignment_at'] ?? '';
  }
  if(data.kind==='products') {
    const previousBrand = cat.products.find(p => p['id'] === row.id);
    row.data['brand_assigned_at'] = previousBrand?.['brand'] !== row.data['brand'] ? new Date().toISOString() : previousBrand?.['brand_assigned_at'] ?? '';
    Object.assign(row.data, validateVariableSettings(row.data));
    row.data['variations']=validateVariations(row.data['variations']??[]);
    // A variation SKU may not newly copy another product's SKU; SKUs this product already had stay allowed.
    const before = new Set([String(cat.products.find(p => p['id'] === row.id)?.['sku'] ?? ''), ...storedVariations(cat.products.find(p => p['id'] === row.id)).map(v => v.sku)].map(x => x.toLowerCase()).filter(Boolean));
    const others = new Map<string, string>();
    for (const p of cat.products) if (p['id'] !== row.id) for (const sku of [String(p['sku'] ?? ''), ...storedVariations(p).map(v => v.sku)]) if (sku) others.set(sku.toLowerCase(), String(p['name']));
    for (const v of row.data['variations'] as { sku: string }[]) { const k = v.sku.toLowerCase(); if (k && !before.has(k) && others.has(k)) throw new Error(`The SKU "${v.sku}" is already used by ${others.get(k)}.`); }
  }
  if(data.kind==='products') Object.assign(row.data,validateProductOptions(row.data,cat.categories as {id:string}[],cat.products as {id:string}[]));
  if (data.kind === 'products') {
    const previous = cat.products.find(p => p['id'] === row.id);
    const aliases = [...new Set([...(previous?.['previous_slugs'] ?? []), ...(previous?.['slug'] && previous['slug'] !== row.data['slug'] ? [previous['slug']] : [])])].filter(s => s !== row.data['slug']);
    row.data['previous_slugs'] = aliases;
  }
  if (data.kind === 'products' || data.kind === 'categories') {
    const clash = (cat[data.kind] as any[]).find((r) => r.slug === row.data['slug'] && r.id !== row.id);
    if (clash) throw new Error(`Another item already uses the link name "${row.data['slug']}".`);
  }
  if (data.kind === 'categories' && row.data['parent_id'] === row.id) throw new Error('A category cannot be its own parent.');
  if (data.kind === 'categories' && row.data['parent_id'] && !cat.categories.some(c => c['id'] === row.data['parent_id'])) throw new Error('Choose an existing parent category.');
  if (data.kind !== 'site_settings') { const stored = await db.from('catalog_items').select('data').eq('kind', data.kind).eq('id', row.id).maybeSingle(); if (stored.data?.data?._deleted) row.data['_deleted'] = true; }
  const res = await db.from('catalog_items').upsert({ kind: data.kind, id: row.id, data: row.data, updated_at: new Date().toISOString() });
  if (res.error) throw new Error(res.error.message);
  invalidateCatalog();
  await log(db, context as Ctx, email, `catalog.${data.kind}.save`, String(row.data['name'] ?? row.id));
  return { id: row.id, item: row.data as Record<string, any> };
});

export const deleteCatalogItem = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((i: unknown) => z.object({ kind: kind.exclude(['site_settings']), id: z.string().min(1).max(200) }).parse(i)).handler(async ({ data, context }) => {
  const { db, email } = await staff(context as Ctx, data.kind);
  const cat = await loadCatalogKinds([data.kind]);
  const row = (cat[data.kind] as any[]).find((r) => r.id === data.id);
  if (!row) throw new Error('Not found.');
  // Deleting a category also retires its subcategories; products are never touched and stay in the shop.
  const ids = new Set([data.id]);
  if (data.kind === 'categories') for (let grew = true; grew;) { grew = false; for (const c of cat.categories) if (c['parent_id'] && ids.has(String(c['parent_id'])) && !ids.has(String(c['id']))) { ids.add(String(c['id'])); grew = true; } }
  const rows = (cat[data.kind] as any[]).filter((r) => ids.has(String(r.id)));
  const res = await db.from('catalog_items').upsert(rows.map((r) => ({ kind: data.kind, id: String(r.id), data: { ...r, _deleted: true }, updated_at: new Date().toISOString() })));
  if (res.error) throw new Error(res.error.message);
  invalidateCatalog();
  await log(db, context as Ctx, email, `catalog.${data.kind}.delete`, String(row.name ?? data.id));
  return { ok: true, ids: [...ids] };
});

// Homepage Display switches change only the existing on/off field of one product or category; every other saved detail stays as it is.
export const setHomepageDisplay = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((i: unknown) => z.object({ area: z.enum(HOME_DISPLAY_AREAS), id: z.string().min(1).max(200), on: z.boolean() }).parse(i)).handler(async ({ data, context }) => {
  const kindName = HOME_DISPLAY_KIND[data.area], field = HOME_DISPLAY_FIELD[data.area];
  const { db, email } = await staff(context as Ctx, kindName);
  const cat = await loadCatalogKinds([kindName]);
  const current = (cat[kindName] as any[]).find((r) => r.id === data.id);
  if (!current) throw new Error('Not found.');
  if (data.area === 'main' && current.parent_id) throw new Error('Only main categories can be shown in the homepage category row.');
  const stored = await db.from('catalog_items').select('data').eq('kind', kindName).eq('id', data.id).maybeSingle();
  if (stored.error) throw new Error(stored.error.message);
  const base = stored.data?.data ?? current;
  const res = await db.from('catalog_items').upsert({ kind: kindName, id: data.id, data: { ...base, [field]: data.on }, updated_at: new Date().toISOString() });
  if (res.error) throw new Error(res.error.message);
  invalidateCatalog();
  await log(db, context as Ctx, email, `catalog.${kindName}.homepage`, String(current.name ?? data.id), { area: data.area, on: data.on });
  return { id: data.id, field, on: data.on };
});

/** Order of the homepage main-category slider; stored as `home_order` on each main category so the shop/menu `sort_order` stays untouched. */
export const setHomeCategoryOrder = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((i: unknown) => z.object({ ids: z.array(z.string().min(1).max(200)).min(1).max(300), add: z.string().min(1).max(200).optional() }).parse(i)).handler(async ({ data, context }) => {
  const { db, email } = await staff(context as Ctx, 'categories');
  const ids = [...new Set(data.ids)];
  const stored = await db.from('catalog_items').select('id,data').eq('kind', 'categories').in('id', ids);
  if (stored.error) throw new Error(stored.error.message);
  const byId = new Map((stored.data ?? []).map((r: any) => [String(r.id), r.data ?? {}]));
  const cat = await loadCatalogKinds(['categories']);
  const known = new Map((cat['categories'] as any[]).map((r) => [String(r.id), r]));
  const rows = ids.map((id, index) => { const base = byId.get(id) ?? known.get(id); if (!base || base.parent_id) throw new Error('Only main categories can be ordered in the homepage category slider.'); return { kind: 'categories', id, data: { ...base, home_order: index, ...(id === data.add ? { show_on_home: true } : {}) }, updated_at: new Date().toISOString() }; });
  const res = await db.from('catalog_items').upsert(rows);
  if (res.error) throw new Error(res.error.message);
  invalidateCatalog();
  await log(db, context as Ctx, email, 'catalog.categories.home_order', `${rows.length} main categories`, { ids });
  return { ids };
});

export const importProducts = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((i: unknown) => z.object({ rows: z.array(z.record(z.string(), z.any())).min(1).max(2000) }).parse(i)).handler(async ({ data, context }) => {
  const { db, email } = await staff(context as Ctx, 'products');
  const cat = await loadCatalog();
  const bySku = new Map(cat.products.filter((p) => p['sku']).map((p) => [String(p['sku']), p]));
  const rows = data.rows.map((r) => { const ex = r['sku'] ? bySku.get(String(r['sku'])) : undefined; const merged: Record<string, any> = { ...(ex ?? {}), ...r, id: ex?.['id'] ?? r['id'] }; if ('specifications' in r && !('spec_rows' in r)) delete merged['spec_rows']; const row=normalise('products', merged); row.data['brand_assigned_at'] = ex?.['brand'] !== row.data['brand'] ? new Date().toISOString() : ex?.['brand_assigned_at'] ?? ''; Object.assign(row.data,validateProductOptions(row.data,cat.categories as {id:string}[],cat.products as {id:string}[]));return row; });
  const stored = await db.from('catalog_items').select('id,data').eq('kind', 'products').in('id', rows.map((r) => r.id));
  const trashed = new Set((stored.data ?? []).filter((x: any) => x.data?._deleted).map((x: any) => String(x.id)));
  for (const r of rows) if (trashed.has(r.id)) r.data['_deleted'] = true;
  const res = await db.from('catalog_items').upsert(rows.map((r) => ({ kind: 'products', id: r.id, data: r.data, updated_at: new Date().toISOString() })));
  if (res.error) throw new Error(res.error.message);
  invalidateCatalog();
  await log(db, context as Ctx, email, 'catalog.products.import', `${rows.length} products`);
  return { count: rows.length };
});

export const uploadCatalogImage = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((i: unknown) => z.object({ name: z.string().max(200), type: z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/gif']), base64: z.string().max(7_000_000), variants: z.array(z.object({name:z.string().max(200),type:z.literal('image/webp'),base64:z.string().max(7_000_000),width:z.number().int().min(1).max(1600),height:z.number().int().min(1).max(1600)})).max(3).optional() }).parse(i)).handler(async ({ data, context }) => {
  const { db } = await staff(context as Ctx, 'media');
  const ext = data.type.split('/')[1];
  const prefix = `${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}`;
  const path = `${prefix}.${ext}`;
  const bytes = Uint8Array.from(atob(data.base64), (c) => c.charCodeAt(0));
  if (!isImageContent(bytes, data.type)) throw new Error('The file is not a valid image in the selected format.');
  const res = await db.storage.from('catalog-images').upload(path, bytes, { contentType: data.type });
  if (res.error) throw new Error(res.error.message);
  const variants: {url:string;width:number;height:number}[] = [];
  for (const v of data.variants ?? []) {
    const content = Uint8Array.from(atob(v.base64), c => c.charCodeAt(0));
    if (!isImageContent(content,'image/webp')) throw new Error('Invalid optimized image.');
    const variantPath = `${prefix}-${v.width}w.webp`;
    const result = await db.storage.from('catalog-images').upload(variantPath,content,{contentType:'image/webp'});
    if(result.error) throw new Error('Could not save optimized image.');
    variants.push({url:`/uploads/${variantPath}`,width:v.width,height:v.height});
  }
  if (variants.length) {
    const catalog = await loadCatalog();
    const previous = catalog.site_settings.find(s=>s['key']==='image_variants')?.['value'] ?? {};
    const value = {...previous,[`/uploads/${path}`]:variants};
    const stored = await db.from('catalog_items').upsert({kind:'site_settings',id:'image_variants',data:{key:'image_variants',value},updated_at:new Date().toISOString()});
    if(stored.error) throw new Error('Could not save image sizes.');
    invalidateCatalog();
  }
  return { url: `/uploads/${path}` };
});

// ---------- Coupons ----------
const couponSchema = z.object({ id: z.string().guid().optional(), code: z.string().trim().min(2).max(40).regex(/^[A-Za-z0-9_-]+$/), kind: z.enum(['percent', 'fixed']), value: z.number().positive(), min_order: z.number().min(0).default(0), starts_at: z.string().nullable().default(null), expires_at: z.string().nullable().default(null), max_uses: z.number().int().positive().nullable().default(null), active: z.boolean().default(true) }).refine((c) => c.kind !== 'percent' || c.value <= 100, 'Percent discount cannot be more than 100.');
export const listCoupons = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { db } = await staff(context as Ctx, 'coupons');
  const res = await db.from('coupons').select('*').order('created_at', { ascending: false });
  return { rows: res.data ?? [] };
});
export const saveCoupon = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((i: unknown) => couponSchema.parse(i)).handler(async ({ data, context }) => {
  const { db, email } = await staff(context as Ctx, 'coupons');
  const row = { ...data, code: data.code.toUpperCase() };
  const res = data.id ? await db.from('coupons').update(row).eq('id', data.id) : await db.from('coupons').insert(row);
  if (res.error) throw new Error(res.error.code === '23505' ? 'This coupon code already exists.' : res.error.message);
  await log(db, context as Ctx, email, 'coupon.save', row.code);
  return { ok: true };
});
export const deleteCoupon = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((i: unknown) => z.object({ id: z.string().guid() }).parse(i)).handler(async ({ data, context }) => {
  const { db, email } = await staff(context as Ctx, 'coupons');
  await db.from('coupons').delete().eq('id', data.id);
  await log(db, context as Ctx, email, 'coupon.delete', data.id);
  return { ok: true };
});

// ---------- Reports ----------
export const getReport = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((i: unknown) => z.object({ from: z.string(), to: z.string(), group: z.enum(['day', 'month']) }).parse(i)).handler(async ({ data, context }) => {
  const { db } = await staff(context as Ctx, 'reports');
  const cat = await loadCatalog();
  const res = await db.from('checkout_orders').select('order_number,status,total,discount,shipping_fee,vat_amount,created_at,items,coupon_code').gte('created_at', data.from).lte('created_at', data.to).order('created_at').limit(20000);
  const orders = (res.data ?? []).filter((o: any) => !['cancelled', 'refunded', 'returned'].includes(o.status));
  const periods = new Map<string, any>(); const prods = new Map<string, any>(); const cats = new Map<string, any>(); const coupons = new Map<string, any>();
  const catById = new Map(cat.categories.map((c) => [c['id'], c])); const prodById = new Map(cat.products.map((p) => [p['id'], p]));
  for (const o of orders) {
    const k = data.group === 'day' ? o.created_at.slice(0, 10) : o.created_at.slice(0, 7);
    const e = periods.get(k) ?? { period: k, orders: 0, sales: 0, discount: 0, shipping: 0, vat: 0 };
    e.orders++; e.sales += Number(o.total); e.discount += Number(o.discount || 0); e.shipping += Number(o.shipping_fee || 0); e.vat += Number(o.vat_amount || 0); periods.set(k, e);
    if (o.coupon_code) { const c = coupons.get(o.coupon_code) ?? { code: o.coupon_code, uses: 0, discount: 0 }; c.uses++; c.discount += Number(o.discount || 0); coupons.set(o.coupon_code, c); }
    for (const it of (o.items ?? []) as any[]) {
      const rev = Number(it.price) * Number(it.qty);
      const p = prods.get(it.id) ?? { name: it.name, qty: 0, revenue: 0 }; p.qty += Number(it.qty); p.revenue += rev; prods.set(it.id, p);
      let c: any = catById.get(prodById.get(it.id)?.['category_id']); while (c?.parent_id) c = catById.get(c.parent_id);
      const key = c?.name ?? 'Other'; const ce = cats.get(key) ?? { name: key, qty: 0, revenue: 0 }; ce.qty += Number(it.qty); ce.revenue += rev; cats.set(key, ce);
    }
  }
  const desc = (m: Map<string, any>) => [...m.values()].sort((a, b) => b.revenue - a.revenue);
  return {
    totals: { orders: orders.length, sales: orders.reduce((a: number, o: any) => a + Number(o.total), 0), discount: orders.reduce((a: number, o: any) => a + Number(o.discount || 0), 0) },
    periods: [...periods.values()], products: desc(prods).slice(0, 50), categories: desc(cats), coupons: [...coupons.values()],
    lowStock: cat.products.filter((p) => p['stock'] !== 'in').map((p) => ({ name: p['name'], sku: p['sku'], stock: p['stock'] })),
  };
});

// ---------- Admin accounts ----------
const ROLES = ['admin', 'store_manager', 'order_manager', 'product_manager', 'content_manager'] as const;
export const listAdmins = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { db } = await ownerAdmin(context as Ctx);
  const roles = await db.from('user_roles').select('user_id,role,created_at');
  const users = await db.auth.admin.listUsers({ perPage: 1000 });
  const emails = new Map((users.data?.users ?? []).map((u: any) => [u.id, u.email]));
  return { me: context.userId, rows: (roles.data ?? []).map((r: any) => ({ ...r, email: emails.get(r.user_id) ?? '(unknown)' })) };
});
export const addAdmin = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((i: unknown) => z.object({ email: z.string().trim().email(), role: z.enum(ROLES) }).parse(i)).handler(async ({ data, context }) => {
  const { db, email } = await ownerAdmin(context as Ctx);
  const users = await db.auth.admin.listUsers({ perPage: 1000 });
  const user = (users.data?.users ?? []).find((u: any) => u.email?.toLowerCase() === data.email.toLowerCase());
  if (!user) throw new Error('No account uses this email yet. Ask them to register on the website first, then add them here.');
  const res = await db.from('user_roles').upsert({ user_id: user.id, role: data.role }, { onConflict: 'user_id,role' });
  if (res.error) throw new Error(res.error.message);
  const access = await db.from('admin_access').upsert({ user_id:user.id, role:data.role === 'admin' ? 'admin' : 'manager', active:true, permissions:data.role === 'order_manager' ? ['dashboard','orders','incomplete'] : data.role === 'product_manager' ? ['dashboard','products','categories','brands','inventory','media'] : data.role === 'content_manager' ? ['dashboard','pages','media','seo'] : ['dashboard','orders','incomplete','products','categories','brands','customers','blocked','coupons','shipping','settings','pages','reports','inventory','reviews','returns','messages','newsletter','media','tax','seo','notifications'] });
  if(access.error) throw new Error(access.error.message);
  await log(db, context as Ctx, email, 'admin.add', data.email, { role: data.role });
  return { ok: true };
});
export const removeAdmin = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((i: unknown) => z.object({ user_id: z.string().guid(), role: z.enum(ROLES) }).parse(i)).handler(async ({ data, context }) => {
  const { db, email } = await ownerAdmin(context as Ctx);
  if (data.user_id === context.userId && data.role === 'admin') throw new Error('You cannot remove your own administrator access.');
  const disabled=await db.from('admin_access').update({active:false}).eq('user_id',data.user_id);
  if(disabled.error) throw new Error(disabled.error.message);
  await db.from('user_roles').delete().eq('user_id', data.user_id).eq('role', data.role);
  await log(db, context as Ctx, email, 'admin.remove', data.user_id, { role: data.role });
  return { ok: true };
});
