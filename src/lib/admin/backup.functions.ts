import { createServerFn } from '@tanstack/react-start';
import { sanitizeProductContent } from '@/lib/product-content';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { z } from 'zod';
import { authorize } from './access';
import { invalidateCatalog, mergeCatalog } from '@/lib/catalog-store';
import { isImageContent } from '@/lib/image-validation';
import { readBackupInventory } from '@/lib/catalog-backup';

type Ctx = { supabase: any; userId: string; claims: any };
// Product Backup is limited to the owner-level "backups" permission.
async function owner(context: Ctx) {
  await authorize(context, 'backups');
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  return { db: supabaseAdmin as any, email: String(context.claims?.email ?? '') };
}
async function rawCatalog(db: any) {
  const rows: { kind: string; id: string; data: Record<string, any> }[] = [];
  for (let offset = 0; ; offset += 1000) {
    const res = await db.from('catalog_items').select('kind,id,data').in('kind', ['products', 'categories', 'brands']).order('kind').order('id').range(offset, offset + 999);
    if (res.error) throw new Error('Could not read the product catalog.');
    rows.push(...(res.data ?? []));
    if ((res.data?.length ?? 0) < 1000) break;
  }
  return mergeCatalog(rows);
}
const clean = (r: Record<string, any>) => { const { _deleted, stock_quantity, ...rest } = r; return rest; };

/** Full raw catalog for export; computed storefront fields are left out. */
export const getBackupSource = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { db } = await owner(context as Ctx);
  const cat = await rawCatalog(db);
  const levels = await readBackupInventory(async (offset, limit) => {
    const res = await db.from('inventory_levels').select('product_id,quantity,low_threshold').order('product_id').range(offset, offset + limit - 1);
    if (res.error) throw new Error('Could not read stock levels.');
    return (res.data ?? []).map((l: any) => ({ product_id: String(l.product_id), quantity: Number(l.quantity), low_threshold: Number(l.low_threshold) }));
  });
  const ids = new Set(cat.products.map(p => p['id']));
  return {
    categories: cat.categories.map(clean), products: cat.products.map(clean), brands: cat.brands.map(clean),
    inventory: levels.filter(l => ids.has(l.product_id)),
  };
});

const types = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const;
/** Saves one image from a backup into this server's own image storage and returns its local link. */
export const restoreBackupImage = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((i: unknown) => z.object({ type: z.enum(types), base64: z.string().min(4).max(14_000_000) }).parse(i)).handler(async ({ data, context }) => {
  const { db } = await owner(context as Ctx);
  const bytes = Uint8Array.from(atob(data.base64), c => c.charCodeAt(0));
  if (!isImageContent(bytes, data.type)) throw new Error('Not a valid image file.');
  const path = `restored-${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}.${data.type.split("/")[1]}`; // two levels, as the public image link expects
  const res = await db.storage.from('catalog-images').upload(path, bytes, { contentType: data.type });
  if (res.error) throw new Error('Could not save the image.');
  return { url: `/uploads/${path}` };
});

const id = z.string().min(1).max(200).regex(/^[A-Za-z0-9_.:-]+$/, 'Unsupported ID.');
const safeLink = (v: unknown) => typeof v !== 'string' || v === '' || /^\/(?!\/)/.test(v) || /^https:\/\//.test(v);
const row = z.object({ id, name: z.string().trim().min(1).max(200) }).passthrough();
const rowsInput = z.object({ kind: z.enum(['products', 'brands']), rows: z.array(row).min(1).max(250) });
/** Writes one batch of restored records. Safe to repeat: the same IDs are simply written again. */
export const restoreBackupRows = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((i: unknown) => rowsInput.parse(i)).handler(async ({ data, context }) => {
  const { db } = await owner(context as Ctx);
  const now = new Date().toISOString();
  const out = data.rows.map(r => {
    const d: Record<string, any> = { ...r };
    for (const key of Object.keys(d)) if (key.startsWith('_') || key === 'stock_quantity') delete d[key];
    for (const f of ['image_url', 'logo_url', 'icon_url']) if (!safeLink(d[f])) d[f] = '';
    if (data.kind === 'products') {
      if (!d['category_id']) throw new Error(`Product "${d['name']}" has no category.`);
      d['price'] = Number(d['price'] ?? 0); if (!(d['price'] >= 0)) throw new Error(`Product "${d['name']}" has an invalid price.`);
      d['old_price'] = d['old_price'] == null || d['old_price'] === '' ? null : Number(d['old_price']);
      if (!['in', 'low', 'out'].includes(d['stock'])) d['stock'] = 'in';
      for (const f of ['gallery_urls', 'video_urls', 'setup_category_ids', 'setup_product_ids', 'category_ids']) if (!Array.isArray(d[f])) d[f] = f === 'category_ids' ? [d['category_id']] : [];
      d['gallery_urls'] = d['gallery_urls'].filter((u: unknown) => typeof u === 'string' && u && safeLink(u)).slice(0, 30);
      sanitizeProductContent(d);
    }
    if (data.kind === 'brands') d['sort_order'] = Number(d['sort_order'] ?? 0);
    return { kind: data.kind, id: d['id'], data: d, updated_at: now };
  });
  const res = await db.from('catalog_items').upsert(out);
  if (res.error) throw new Error('Could not save restored records.');
  invalidateCatalog();
  return { count: out.length };
});

const ids = z.array(id).max(50000);
/** Final restore step: stock levels, hiding old records in Replace mode, and the history entry. */
export const finishRestore = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((i: unknown) => z.object({
  mode: z.enum(['replace', 'add']), hide: z.object({ categories: ids, products: ids, brands: ids }),
  productIds: ids,
  inventory: z.array(z.object({ product_id: id, quantity: z.number().int().min(0).max(100000000), low_threshold: z.number().int().min(0).max(100000000) })).max(50000),
  summary: z.record(z.string(), z.any()),
}).parse(i)).handler(async ({ data, context }) => {
  const { db, email } = await owner(context as Ctx);
  const cat = await rawCatalog(db);
  const now = new Date().toISOString();
  const savedIds = new Set(cat.products.map(p => String(p['id'])));
  if (data.productIds.some(id => !savedIds.has(id))) throw new Error('Some restored products are missing. Old products have not been removed.');
  if (data.mode === 'replace' && !data.productIds.length) throw new Error('An empty backup cannot replace the product catalog.');
  const keepIds = new Set(data.productIds);
  const hideRows = data.mode === 'replace' ? (['products', 'brands'] as const).flatMap(kind => { const set = new Set(data.hide[kind]); return cat[kind].filter(r => set.has(r['id']) && (kind !== 'products' || !keepIds.has(String(r['id'])))).map(r => ({ kind, id: String(r['id']), data: { ...r, _deleted: true }, updated_at: now })); }) : [];
  for (let i = 0; i < data.inventory.length; i += 500) { const res = await db.from('inventory_levels').upsert(data.inventory.slice(i, i + 500).map(l => ({ ...l, updated_at: now })), { onConflict: 'product_id' }); if (res.error) throw new Error('Could not restore stock levels.'); }
  for (let i = 0; i < hideRows.length; i += 500) { const res = await db.from('catalog_items').upsert(hideRows.slice(i, i + 500)); if (res.error) throw new Error('Could not remove old catalog records.'); }
  invalidateCatalog();
  // Verify against the database rather than trusting the browser's counts.
  const after = await rawCatalog(db);
  const verified = { categories: after.categories.length, products: after.products.length, brands: after.brands.length };
  await db.from('admin_activity').insert({ actor: (context as Ctx).userId, actor_email: email, action: 'backup.import', target: String(data.summary['filename'] ?? 'product backup').slice(0, 200), details: { ...data.summary, mode: data.mode, hidden: hideRows.length, verified } });
  return { hidden: hideRows.length, verified };
});

export const logBackupEvent = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((i: unknown) => z.object({ action: z.enum(['backup.export', 'backup.import']), target: z.string().max(200), details: z.record(z.string(), z.any()) }).parse(i)).handler(async ({ data, context }) => {
  const { db, email } = await owner(context as Ctx);
  await db.from('admin_activity').insert({ actor: (context as Ctx).userId, actor_email: email, action: data.action, target: data.target, details: data.details });
  return { ok: true };
});

export const listBackupHistory = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { db } = await owner(context as Ctx);
  const res = await db.from('admin_activity').select('id,action,target,details,actor_email,created_at').in('action', ['backup.export', 'backup.import']).order('created_at', { ascending: false }).limit(200);
  if (res.error) throw new Error('Could not load backup history.');
  return (res.data ?? []) as { id: string; action: string; target: string; details: Record<string, any>; actor_email: string; created_at: string }[];
});
