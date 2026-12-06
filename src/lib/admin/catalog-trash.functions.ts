import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { authorize } from './access';
import { catalogTrashIds, catalogTrashTransition, type CatalogRecord } from '@/lib/catalog-trash';

const kind = z.enum(['brands', 'categories']);
export const listCatalogTrash = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({kind}).parse(input))
  .handler(async ({data, context}) => {
    await authorize(context, data.kind);
    const {supabaseAdmin: db} = await import('@/integrations/supabase/client.server');
    const records: CatalogRecord[] = [];
    for(let offset=0;;offset+=1000) {
      const result = await db.from('catalog_items').select('id,data').eq('kind',data.kind).order('id').range(offset,offset+999);
      if(result.error) throw new Error(result.error.message);
      for(const r of result.data ?? []) { const raw = r.data as Record<string,any>; if(raw['_deleted'] && !raw['_permanently_deleted']) records.push({...raw,id:r.id}); }
      if((result.data?.length ?? 0)<1000) break;
    }
    return records;
  });
export const changeCatalogTrash = createServerFn({method:'POST'}).middleware([requireSupabaseAuth])
  .inputValidator((input:unknown) => z.object({kind, ids:z.array(z.string().min(1).max(200)).min(1).max(100),action:z.enum(['trash','restore'])}).parse(input))
  .handler(async ({data,context}) => {
    await authorize(context,data.kind);
    const {supabaseAdmin:db} = await import('@/integrations/supabase/client.server');
    const {loadCatalog,invalidateCatalog} = await import('@/lib/catalog-store');
    const {default:bundled} = await import('@/legacy/db.json');
    const catalog = await loadCatalog();
    const records = new Map<string,CatalogRecord>();
    for(const r of bundled[data.kind]) records.set(r.id,{...r});
    for(const r of catalog[data.kind]) records.set(String(r['id']),r as CatalogRecord);
    for(let offset=0;;offset+=1000) {
      const result = await db.from('catalog_items').select('id,data').eq('kind',data.kind).order('id').range(offset,offset+999);
      if(result.error) throw new Error(result.error.message);
      for(const r of result.data ?? []) records.set(r.id,{...(r.data as Record<string,any>),id:r.id});
      if((result.data?.length ?? 0)<1000) break;
    }
    for(const id of data.ids) { const r=records.get(id); if(!r || r['_permanently_deleted'] || (data.action==='restore' && !r['_deleted'])) throw new Error('Selected item is unavailable. Refresh and try again.'); }
    const at=new Date().toISOString();
    const rows=catalogTrashIds([...records.values()],data.ids,data.action,data.kind==='categories');
    const result=await db.from('catalog_items').upsert(rows.map(r=>({kind:data.kind,id:r.id,data:catalogTrashTransition(r,data.action,at),updated_at:at})));
    if(result.error) throw new Error(result.error.message);
    invalidateCatalog();
    await db.from('admin_activity').insert({actor:context.userId,actor_email:String(context.claims?.email ?? ''),action:`catalog.${data.kind}.${data.action}`,target:`${rows.length} items`,details:{ids:rows.map(r=>r.id)}});
    return {count:rows.length};
  });