import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { authorize } from './access';
import { loadCatalog } from '@/lib/catalog-store';
import { isImageContent } from '@/lib/image-validation';
import { LISTING_WIDTHS, UPLOAD_PATH, WATERMARK_KIND, WATERMARK_PREFIX, productImagePaths, readWatermarkSettings, sizedKey, watermarkPlan, watermarkVersion } from '@/lib/watermark';

const path = z.string().max(200).regex(UPLOAD_PATH);
const admin = async () => (await import('@/integrations/supabase/client.server')).supabaseAdmin;

async function processedFiles(db: Awaited<ReturnType<typeof admin>>) {
  const done: Record<string, string> = {};
  for (let offset = 0; ; offset += 1000) {
    const r = await db.from('catalog_items').select('id,data').eq('kind', WATERMARK_KIND).order('id').range(offset, offset + 999);
    if (r.error) throw new Error('Could not read watermark progress.');
    for (const row of r.data ?? []) done[String(row.id)] = String((row.data as Record<string, unknown> | null)?.['version'] ?? '');
    if ((r.data ?? []).length < 1000) break;
  }
  return done;
}

// Whether this host can make listing sizes on the fly (Lovable Cloud can; cPanel only with the optional image add-on).
let canResize: boolean | null = null;
async function hostResizes(db: Awaited<ReturnType<typeof admin>>, probe: string | undefined) {
  if (canResize !== null || !probe) return canResize ?? true;
  const r = await db.storage.from('catalog-images').download(probe, { transform: { width: 200, quality: 60, resize: 'contain' } }).catch(() => null);
  canResize = !!r && !r.error && !!r.data;
  return canResize;
}

/** What every product image still needs; optionally only one product's images. */
export const getWatermarkPlan = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => z.object({ productId: z.string().max(200).optional() }).parse(v ?? {}))
  .handler(async ({ data, context }) => {
    await authorize(context, 'products');
    const db = await admin();
    const catalog = await loadCatalog();
    const setting = (key: string) => catalog.site_settings.find(s => s['key'] === key)?.['value'];
    const settings = readWatermarkSettings(setting('watermark'));
    const variants = (setting('image_variants') ?? {}) as Record<string, unknown>;
    const products = catalog.products as Record<string, unknown>[];
    const firstImage = products.flatMap(p => productImagePaths(p)).find(p => !/\.gif$/.test(p));
    const sizes = !(await hostResizes(db, firstImage));
    const version = watermarkVersion(settings, sizes);
    const otherImages = productImagePaths([catalog.site_settings.filter(s => s['key'] !== 'image_variants'), catalog.brands, catalog.categories]);
    // Always plan across every product so an image shared with an ON product keeps its watermark.
    // Set by the cPanel server when it draws the current watermark look itself on every request.
    const live = process.env['CM_LIVE_WATERMARK'] === '1';
    let files = watermarkPlan(products, variants, await processedFiles(db), version, { sizes, otherImages, anyLook: live });
    if (data.productId) {
      const own = new Set(watermarkPlan(products.filter(p => String(p['id']) === data.productId), variants, {}, version, { sizes }).map(f => f.path));
      files = files.filter(f => own.has(f.path));
    }
    return { settings, version, sizes, live, files };
  });

/** Original (never public once watermarked) for drawing in the admin's browser. */
export const getWatermarkSource = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => z.object({ path }).parse(v))
  .handler(async ({ data, context }) => {
    await authorize(context, 'products');
    const db = await admin();
    const r = await db.storage.from('catalog-images').download(data.path);
    if (r.error || !r.data) throw new Error('Original image not found.');
    const bytes = new Uint8Array(await r.data.arrayBuffer());
    if (bytes.length > 12 * 1024 * 1024) throw new Error('Original image is too large to process.');
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return { type: r.data.type || 'image/jpeg', base64: btoa(bin) };
  });

const sizeInput = z.object({ w: z.union([z.literal(200), z.literal(400), z.literal(700)]), wm: z.boolean(), base64: z.string().max(4_000_000) });
export const saveWatermarkedImage = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => z.object({ path, type: z.enum(['image/jpeg', 'image/png', 'image/webp']).optional(), base64: z.string().max(16_000_000).optional(), version: z.string().max(80), sizes: z.array(sizeInput).max(LISTING_WIDTHS.length * 2).optional() })
    .refine(d => !!d.type === !!d.base64, 'Image type and data go together').parse(v))
  .handler(async ({ data, context }) => {
    await authorize(context, 'products');
    const db = await admin();
    const bucket = db.storage.from('catalog-images');
    if (data.type && data.base64) {
      const bytes = Uint8Array.from(atob(data.base64), c => c.charCodeAt(0));
      if (!isImageContent(bytes, data.type)) throw new Error('Invalid watermarked image.');
      const up = await bucket.upload(WATERMARK_PREFIX + data.path, bytes, { contentType: data.type, upsert: true });
      if (up.error) throw new Error('Could not save the watermarked image.');
    }
    for (const s of data.sizes ?? []) {
      const bytes = Uint8Array.from(atob(s.base64), c => c.charCodeAt(0));
      if (!isImageContent(bytes, 'image/webp')) throw new Error('Invalid listing image.');
      const up = await bucket.upload(sizedKey(s.w, (s.wm ? WATERMARK_PREFIX : '') + data.path), bytes, { contentType: 'image/webp', upsert: true });
      if (up.error) throw new Error('Could not save the listing image.');
    }
    const row = await db.from('catalog_items').upsert({ kind: WATERMARK_KIND, id: data.path, data: { version: data.version, at: new Date().toISOString() }, updated_at: new Date().toISOString() });
    if (row.error) throw new Error('Could not record watermark progress.');
    return { ok: true };
  });

/** For products switched OFF: the public URL serves the original again. */
export const removeWatermarkedImages = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => z.object({ paths: z.array(path).min(1).max(200) }).parse(v))
  .handler(async ({ data, context }) => {
    await authorize(context, 'products');
    const db = await admin();
    const r = await db.storage.from('catalog-images').remove(data.paths.flatMap(p => [WATERMARK_PREFIX + p, ...LISTING_WIDTHS.map(w => sizedKey(w, WATERMARK_PREFIX + p))]));
    if (r.error) throw new Error('Could not remove watermarked copies.');
    const d = await db.from('catalog_items').delete().eq('kind', WATERMARK_KIND).in('id', data.paths);
    if (d.error) throw new Error('Could not record watermark progress.');
    return { removed: data.paths.length };
  });

export const logWatermarkRun = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => z.object({ processed: z.number().int().min(0), failed: z.number().int().min(0), removed: z.number().int().min(0) }).parse(v))
  .handler(async ({ data, context }) => {
    await authorize(context, 'products');
    const db = await admin();
    await db.from('admin_activity').insert({ actor: context.userId, actor_email: String(context.claims.email ?? ''), action: 'Product image watermark run', target: `${data.processed} processed, ${data.failed} failed, ${data.removed} removed` });
    return { ok: true };
  });
