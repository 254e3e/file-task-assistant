import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { z } from 'zod';
import { authorize } from './access';
import { isProductInTrash, transitionProduct, type TrashProduct } from '@/lib/product-trash';

export const listProductTrash = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  await authorize(context, 'products');
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const rows: TrashProduct[] = [];
  for (let offset = 0; ; offset += 1000) {
    const res = await supabaseAdmin.from('catalog_items').select('id,data').eq('kind', 'products').order('id').range(offset, offset + 999);
    if (res.error) throw new Error(res.error.message);
    for (const row of res.data ?? []) {
      const product = { ...(row.data as Record<string, any>), id: row.id };
      if (isProductInTrash(product)) rows.push(product);
    }
    if ((res.data?.length ?? 0) < 1000) break;
  }
  return rows;
});

export const changeProductTrash = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ ids: z.array(z.string().min(1).max(200)).min(1).max(100), action: z.enum(['trash', 'restore', 'permanent']) }).parse(input))
  .handler(async ({ data, context }) => {
    await authorize(context, 'products');
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { loadCatalog, invalidateCatalog } = await import('@/lib/catalog-store');
    const { default: bundled } = await import('@/legacy/db.json');
    const ids = [...new Set(data.ids)];
    const res = await supabaseAdmin.from('catalog_items').select('id,data').eq('kind', 'products').in('id', ids);
    if (res.error) throw new Error(res.error.message);
    const overrides = new Map((res.data ?? []).map(row => [row.id, row.data as Record<string, any>]));
    const catalog = await loadCatalog();
    const at = new Date().toISOString();
    // Validate every selected product before any write; raw records preserve stock/manual rating fields.
    const rows = ids.map(id => {
      const source = overrides.get(id) ?? bundled.products.find(product => product.id === id);
      if (!source) throw new Error('A selected product is no longer available. Refresh and try again.');
      return { kind: 'products', id, data: transitionProduct({ ...source, id }, data.action, catalog.categories as { id: string }[], at), updated_at: at };
    });
    const written = await supabaseAdmin.from('catalog_items').upsert(rows);
    if (written.error) throw new Error(written.error.message);
    invalidateCatalog();
    await supabaseAdmin.from('admin_activity').insert({ actor: context.userId, actor_email: String(context.claims?.email ?? ''), action: `Products ${data.action === 'trash' ? 'moved to Trash' : data.action === 'restore' ? 'restored' : 'permanently deleted'}`, target: `${rows.length} products`, details: { ids } });
    return { count: rows.length };
  });