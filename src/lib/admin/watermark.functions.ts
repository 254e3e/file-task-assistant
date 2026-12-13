import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { authorize } from './access';
import { loadCatalog } from '@/lib/catalog-store';
import { isImageContent } from '@/lib/image-validation';
import { UPLOAD_PATH, WATERMARK_KIND, WATERMARK_PREFIX, readWatermarkSettings, watermarkPlan, watermarkVersion } from '@/lib/watermark';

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

/** What every product image still needs; optionally only one product's images. */
export const getWatermarkPlan = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => z.object({ productId: z.string().max(200).optional() }).parse(v ?? {}))
  .handler(async ({ data, context }) => {
    await authorize(context, 'products');
    const db = await admin();
    const catalog = await loadCatalog();
    const setting = (key: string) => catalog.site_settings.find(s => s['key'] === key)?.['value'];
    const settings = readWatermarkSettings(setting('watermark'));
    const version = watermarkVersion(settings);
    const variants = (setting('image_variants') ?? {}) as Record<string, unknown>;
    const products = catalog.products as Record<string, unknown>[];
    // Always plan across every product so an image shared with an ON product keeps its watermark.
    let files = watermarkPlan(products, variants, await processedFiles(db), version);
    if (data.productId) {
      const own = new Set(watermarkPlan(products.filter(p => String(p['id']) === data.productId), variants, {}, version).map(f => f.path));
      files = files.filter(f => own.has(f.path));
    }
    return { settings, version, files };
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

export const saveWatermarkedImage = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => z.object({ path, type: z.enum(['image/jpeg', 'image/png', 'image/webp']), base64: z.string().max(16_000_000), version: z.string().max(80) }).parse(v))
  .handler(async ({ data, context }) => {
    await authorize(context, 'products');
    const db = await admin();
    const bytes = Uint8Array.from(atob(data.base64), c => c.charCodeAt(0));
    if (!isImageContent(bytes, data.type)) throw new Error('Invalid watermarked image.');
    const up = await db.storage.from('catalog-images').upload(WATERMARK_PREFIX + data.path, bytes, { contentType: data.type, upsert: true });
    if (up.error) throw new Error('Could not save the watermarked image.');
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
    const r = await db.storage.from('catalog-images').remove(data.paths.map(p => WATERMARK_PREFIX + p));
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
