import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { z } from 'zod';
import { authorize } from './access';
import { invoiceCompanySchema, invoiceEditSchema, buildInvoice, renderInvoiceHtml, resolveInvoiceCompany, type InvoiceRecord } from '@/lib/invoice';

type Ctx = { supabase: any; userId: string; claims: any };
async function staff(context: Ctx, section: string) {
  await authorize(context, section);
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  return { db: supabaseAdmin as any, email: String(context.claims?.email ?? '') };
}
const log = (db: any, ctx: Ctx, email: string, action: string, target: string, details: Record<string, unknown> = {}) =>
  db.from('admin_activity').insert({ actor: ctx.userId, actor_email: email, action, target, details });
const PAGE = 20;

export const listInvoices = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ q: z.string().max(100).default(''), page: z.number().int().min(1).default(1) }).parse(i))
  .handler(async ({ data, context }) => {
    const { db } = await staff(context as Ctx, 'orders');
    const { loadCatalog, setting } = await import('@/lib/catalog-store');
    let q = db.from('checkout_orders').select('*', { count: 'exact' }).neq('status', 'cancelled');
    const term = data.q.replace(/[^\w@.+\- ]/g, '').trim();
    if (term) q = q.or(`order_number.ilike.%${term.replace(/^INV-/i, '')}%,customer_name.ilike.%${term}%,billing->>email.ilike.%${term}%,billing->>phone.ilike.%${term}%`);
    const res = await q.order('created_at', { ascending: false }).range((data.page - 1) * PAGE, data.page * PAGE - 1);
    if (res.error) throw new Error(res.error.message);
    const ids = (res.data ?? []).map((o: any) => o.id);
    const [recs, catalog] = await Promise.all([ids.length ? db.from('catalog_items').select('id,data').eq('kind', 'invoices').in('id', ids) : { data: [] }, loadCatalog()]);
    const company = resolveInvoiceCompany(setting(catalog, 'invoice'), setting(catalog, 'contact'));
    const byId = new Map<string, InvoiceRecord>((recs.data ?? []).map((r: any) => [String(r.id), r.data as InvoiceRecord]));
    const rows = (res.data ?? []).map((o: any) => { const r = byId.get(o.id); const d = buildInvoice(o, r, company); return { id: o.id, number: d.number, order_number: d.order_number, customer: d.bill_name, email: d.bill_email, total: d.total, status: d.status, payment_status: d.payment_status, issued_at: d.issued_at, email_status: d.email_status, edited: Boolean(r?.edited) }; });
    return { rows, total: res.count ?? 0, pageSize: PAGE };
  });

export const getInvoice = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { db } = await staff(context as Ctx, 'orders');
    const { invoiceContext } = await import('./invoice-mail.server');
    const { doc } = await invoiceContext(db, data.id);
    return { doc, html: renderInvoiceHtml(doc) };
  });

export const saveInvoice = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid(), edit: invoiceEditSchema }).parse(i))
  .handler(async ({ data, context }) => {
    const { db, email } = await staff(context as Ctx, 'orders');
    const cur = await db.from('catalog_items').select('data').eq('kind', 'invoices').eq('id', data.id).maybeSingle();
    const prev = (cur.data?.data ?? {}) as InvoiceRecord;
    const next: InvoiceRecord = { ...data.edit, edited: true, ...(prev.email_status ? { email_status: prev.email_status } : {}), ...(prev.emailed_at ? { emailed_at: prev.emailed_at } : {}), ...(prev.email_to ? { email_to: prev.email_to } : {}) };
    const res = await db.from('catalog_items').upsert({ kind: 'invoices', id: data.id, data: next, updated_at: new Date().toISOString() });
    if (res.error) throw new Error(res.error.message);
    await log(db, context as Ctx, email, 'Invoice edited', data.edit.number);
    return { ok: true };
  });

export const sendInvoiceEmail = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { db, email } = await staff(context as Ctx, 'orders');
    const { deliverInvoice } = await import('./invoice-mail.server');
    const status = await deliverInvoice(db, data.id, 'manual-' + Date.now());
    await log(db, context as Ctx, email, 'Invoice email sent', data.id, { status });
    return { status };
  });

export const getInvoiceSettings = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  await staff(context as Ctx, 'orders');
  const { loadCatalog, setting } = await import('@/lib/catalog-store');
  const catalog = await loadCatalog();
  return resolveInvoiceCompany(setting(catalog, 'invoice'), setting(catalog, 'contact'));
});

export const saveInvoiceSettings = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => invoiceCompanySchema.parse(i))
  .handler(async ({ data, context }) => {
    const { db, email } = await staff(context as Ctx, 'settings');
    const res = await db.from('catalog_items').upsert({ kind: 'site_settings', id: 'invoice', data: { key: 'invoice', value: data }, updated_at: new Date().toISOString() });
    if (res.error) throw new Error(res.error.message);
    const { invalidateCatalog } = await import('@/lib/catalog-store');
    invalidateCatalog();
    await log(db, context as Ctx, email, 'Invoice company details updated', data.name);
    return { ok: true };
  });
