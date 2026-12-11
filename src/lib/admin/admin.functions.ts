import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { z } from 'zod';
import { normalizeContact } from '@/lib/blocklist';
import { loadCatalog } from '@/lib/catalog-store';
import { authorize } from './access';
import { orderIdentity, sameIdentity } from './self-dealing';

export const ORDER_STATUSES = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'returned', 'refunded'] as const;
export const PAYMENT_STATUSES = ['unpaid', 'paid', 'refunded'] as const;

type Ctx = { supabase: any; userId: string; claims: any };

async function staff(context: Ctx, section: string) {
  await authorize(context, section);
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  return { db: supabaseAdmin, email: String(context.claims?.email ?? '') };
}

/** Non-owner staff may not change a record about themselves (own order payment, own block). Super Admins are the owner and stay allowed. */
async function refuseOwnRecord(db: any, ctx: Ctx, email: string, subject: () => Promise<import('./self-dealing').Identity | null>, message: string) {
  const a = await db.from('admin_access').select('role').eq('user_id', ctx.userId).maybeSingle();
  if (a.data?.role === 'super_admin') return;
  const who = await subject();
  if (!who) return;
  const { actorIdentity } = await import('./self-dealing.server');
  if (sameIdentity(await actorIdentity(db, ctx.userId, email), who)) throw new Error(message);
}
async function log(db: any, ctx: Ctx, email: string, action: string, target: string, details: Record<string, unknown> = {}) {
  await db.from('admin_activity').insert({ actor: ctx.userId, actor_email: email, action, target, details });
}


export const getAdminMe = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  // A device blocked after 3 wrong admin passwords cannot open the admin panel, even with a session from another sign-in path.
  const guard = await import('./login-guard.server');
  if (await guard.deviceBlocked(guard.requestIp())) throw new Error('Too many failed attempts. This device is blocked from admin login for 24 hours.');
  const result = await context.supabase.from('admin_access').select('role,active,permissions').eq('user_id',context.userId).maybeSingle();
  const access=result.data;
  // Before any device is approved, the first active super admin here becomes the first approved device; afterwards only approved devices pass.
  const devices = await import('./device-access.server');
  if (!result.error && access?.active && access.role === 'super_admin') await devices.approveFirstDevice({ id: context.userId, email: String((context.claims as any)?.email ?? '') });
  await devices.assertApprovedDevice();
  return { email: String((context.claims as any)?.email ?? ''), roles: access ? [access.role] : [], isStaff: Boolean(!result.error && access?.active), access };

});

const rangeSchema = z.object({ from: z.string(), to: z.string() });

export const getDashboard = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((i: unknown) => rangeSchema.parse(i)).handler(async ({ data, context }) => {
  const access=await authorize(context as Ctx,'dashboard');
  if(access.role!=='super_admin'&&!['orders','customers','reports','products','activity'].every(s=>access.permissions.includes(s))) throw new Error('Dashboard financial overview requires orders, customers, reports, products and activity access.');
  const { db } = await staff(context as Ctx, 'dashboard');
  const catalog = await loadCatalog();
  const [all, ranged, activity, profiles] = await Promise.all([
    db.from('checkout_orders').select('id,status,total,created_at').order('created_at', { ascending: false }).limit(5000),
    db.from('checkout_orders').select('id,order_number,customer_name,status,total,created_at,items').gte('created_at', data.from).lte('created_at', data.to).order('created_at', { ascending: false }).limit(5000),
    db.from('admin_activity').select('*').order('created_at', { ascending: false }).limit(8),
    db.from('profiles').select('id,full_name,phone,created_at').order('created_at', { ascending: false }).limit(5000),
  ]);
  const orders = all.data ?? [];
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  const live = (o: any) => !['cancelled', 'refunded', 'returned'].includes(o.status);
  const sum = (xs: any[]) => xs.filter(live).reduce((a, o) => a + Number(o.total || 0), 0);
  const count = (s: string) => orders.filter((o: any) => o.status === s).length;
  const r = ranged.data ?? [];
  const byDay = new Map<string, { date: string; sales: number; orders: number }>();
  for (const o of r) { const k = o.created_at.slice(0, 10); const e = byDay.get(k) ?? { date: k, sales: 0, orders: 0 }; e.orders++; if (live(o)) e.sales += Number(o.total || 0); byDay.set(k, e); }
  const statusMix = ORDER_STATUSES.map((s) => ({ status: s, count: r.filter((o: any) => o.status === s).length })).filter((s) => s.count);
  const productSales = new Map<string, { name: string; qty: number; revenue: number; image: string }>();
  const catById = new Map((catalog as any).categories.map((c: any) => [c.id, c]));
  const prodById = new Map((catalog as any).products.map((p: any) => [p.id, p]));
  const catSales = new Map<string, { name: string; revenue: number }>();
  for (const o of r.filter(live)) for (const it of (o.items as any[]) ?? []) {
    const e = productSales.get(it.id) ?? { name: it.name, qty: 0, revenue: 0, image: it.image ?? '' };
    e.qty += Number(it.qty || 0); e.revenue += Number(it.price || 0) * Number(it.qty || 0); productSales.set(it.id, e);
    const p: any = prodById.get(it.id); let c: any = p && catById.get(p.category_id);
    while (c?.parent_id) c = catById.get(c.parent_id);
    if (c) { const ce = catSales.get(c.id) ?? { name: c.name, revenue: 0 }; ce.revenue += Number(it.price || 0) * Number(it.qty || 0); catSales.set(c.id, ce); }
  }
  const prof = profiles.data ?? [];
  const products = (catalog as any).products as any[];
  return {
    cards: {
      totalOrders: orders.length,
      todayOrders: orders.filter((o: any) => new Date(o.created_at) >= today).length,
      pending: count('pending'), processing: count('processing') + count('confirmed') + count('shipped'),
      completed: count('delivered'), cancelled: count('cancelled'),
      totalSales: sum(orders), todaySales: sum(orders.filter((o: any) => new Date(o.created_at) >= today)),
      monthRevenue: sum(orders.filter((o: any) => new Date(o.created_at) >= monthStart)),
      rangeSales: sum(r), rangeOrders: r.length,
      totalProducts: products.length,
      lowStock: products.filter((p) => p.stock === 'low').length,
      outOfStock: products.filter((p) => p.stock === 'out').length,
      totalCustomers: prof.length,
      newCustomers: prof.filter((p: any) => p.created_at >= data.from && p.created_at <= data.to).length,
    },
    series: [...byDay.values()].sort((a, b) => a.date.localeCompare(b.date)),
    statusMix,
    recentOrders: r.slice(0, 6).map(({ items, ...o }: any) => o),
    topProducts: [...productSales.values()].sort((a, b) => b.qty - a.qty).slice(0, 5),
    topCategories: [...catSales.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5),
    stockAlerts: products.filter((p) => p.stock === 'low' || p.stock === 'out').slice(0, 6).map((p) => ({ id: p.id, name: p.name, stock: p.stock, image: p.image_url })),
    recentCustomers: prof.slice(0, 5),
    activity: activity.data ?? [],
  };
});

const listSchema = z.object({ status: z.string().default('all'), q: z.string().max(100).default(''), from: z.string().optional(), to: z.string().optional(), page: z.number().int().min(1).default(1) });
const PAGE = 20;

export const listOrders = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((i: unknown) => listSchema.parse(i)).handler(async ({ data, context }) => {
  const { db } = await staff(context as Ctx, 'orders');
  let q = db.from('checkout_orders').select('id,order_number,customer_name,billing,total,status,payment_status,payment_method,shipping_label,created_at', { count: 'exact' });
  if (data.status === 'new') q = q.gte('created_at', new Date(Date.now() - 86400000).toISOString());
  else if (data.status !== 'all') q = q.eq('status', data.status);
  if (data.from) q = q.gte('created_at', data.from);
  if (data.to) q = q.lte('created_at', data.to);
  const term = data.q.replace(/[^\w@.+\- ]/g, '').trim();
  if (term) q = q.or(`order_number.ilike.%${term}%,customer_name.ilike.%${term}%,billing->>email.ilike.%${term}%,billing->>phone.ilike.%${term}%`);
  const res = await q.order('created_at', { ascending: false }).range((data.page - 1) * PAGE, data.page * PAGE - 1);
  if (res.error) throw new Error(res.error.message);
  const counts = await db.from('checkout_orders').select('status');
  const byStatus: Record<string, number> = {};
  for (const o of counts.data ?? []) byStatus[o.status] = (byStatus[o.status] ?? 0) + 1;
  return { rows: res.data ?? [], total: res.count ?? 0, pageSize: PAGE, byStatus };
});

export const getOrder = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((i: unknown) => z.object({ id: z.string().guid() }).parse(i)).handler(async ({ data, context }) => {
  const { db } = await staff(context as Ctx, 'orders');
  const o = await db.from('checkout_orders').select('*').eq('id', data.id).single();
  if (o.error) throw new Error('Order not found');
  const [hist, others] = await Promise.all([
    db.from('order_status_history').select('*').eq('order_id', data.id).order('created_at'),
    db.from('checkout_orders').select('id,order_number,total,status,created_at').eq('billing->>email', (o.data.billing as any)?.email ?? '').neq('id', data.id).order('created_at', { ascending: false }).limit(10),
  ]);
  return { order: o.data, history: hist.data ?? [], customerOrders: others.data ?? [] };
});

export const updateOrderStatus = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((i: unknown) => z.object({ ids: z.array(z.string().guid()).min(1).max(200), status: z.enum(ORDER_STATUSES), note: z.string().max(500).default('') }).parse(i)).handler(async ({ data, context }) => {
  const { db, email } = await staff(context as Ctx, 'orders');
  const before = await db.from('checkout_orders').select('id,status').in('id', data.ids);
  const res = await db.from('checkout_orders').update({ status: data.status, updated_at: new Date().toISOString() }).in('id', data.ids).select('id,order_number');
  if (res.error) throw new Error(res.error.message);
  // Cancelling returns reserved stock once; reopening a cancelled order takes it again.
  await (await import('@/lib/order-stock.server')).syncCancelledStock(db, (before.data ?? []) as { id: string; status: string }[], data.status);
  // Newly confirmed orders email their invoice to the customer; a mail problem never undoes the status change.
  let invoices: Record<string, string> = {};
  if (data.status === 'confirmed') {
    const fresh = (before.data ?? []).filter((o: any) => o.status !== 'confirmed').map((o: any) => o.id as string);
    if (fresh.length) {
      const { deliverInvoice } = await import('./invoice-mail.server');
      const results = await Promise.all(fresh.map(async (id: string) => [id, await deliverInvoice(db, id, 'confirmed').catch(() => 'failed')] as const));
      invoices = Object.fromEntries(results);
    }
  }
  await db.from('order_status_history').insert(data.ids.map((id) => ({ order_id: id, status: data.status, note: data.note, changed_by: context.userId, changed_by_email: email })));
  await log(db, context as Ctx, email, 'Order status changed', (res.data ?? []).map((o: any) => o.order_number).join(', '), { status: data.status });
  return { updated: res.data?.length ?? 0, invoices };
});

export const updateOrderDetails = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((i: unknown) => z.object({ id: z.string().guid(), payment_status: z.enum(PAYMENT_STATUSES), internal_notes: z.string().max(4000) }).parse(i)).handler(async ({ data, context }) => {
  const { db, email } = await staff(context as Ctx, 'orders');
  await refuseOwnRecord(db, context as Ctx, email, async () => {
    const o = await db.from('checkout_orders').select('user_id,billing,shipping_address,payment_status').eq('id', data.id).maybeSingle();
    if (o.error || !o.data) throw new Error('Order not found');
    return o.data.payment_status === data.payment_status ? null : orderIdentity(o.data);
  }, 'You cannot change the payment status of your own order. Ask the store owner.');
  const res = await db.from('checkout_orders').update({ payment_status: data.payment_status, internal_notes: data.internal_notes, updated_at: new Date().toISOString() }).eq('id', data.id).select('order_number').single();
  if (res.error) throw new Error(res.error.message);
  await log(db, context as Ctx, email, 'Order updated', res.data.order_number, { payment_status: data.payment_status });
  return { ok: true };
});

export const listCustomers = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((i: unknown) => z.object({ q: z.string().max(100).default('') }).parse(i)).handler(async ({ data, context }) => {
  const { db } = await staff(context as Ctx, 'customers') as { db: any; email: string };
  const [orders, profiles, users, blocks] = await Promise.all([
    db.from('checkout_orders').select('billing,total,status,created_at,user_id').limit(10000) as any,
    db.from('profiles').select('*'),
    db.auth.admin.listUsers({ perPage: 1000 }),
    db.from('blocked_contacts').select('kind,value,active,expires_at'),
  ]);
  const map = new Map<string, any>();
  const emailById = new Map((users.data?.users ?? []).map((u: any) => [u.id, u]));
  for (const u of users.data?.users ?? []) {
    const p = (profiles.data ?? []).find((x: any) => x.id === u.id);
    map.set(String(u.email).toLowerCase(), { key: String(u.email).toLowerCase(), id: u.id, email: u.email, name: p?.full_name || '', phone: p?.phone || '', registered: u.created_at, registeredAccount: true, orders: 0, spent: 0, lastOrder: null as string | null });
  }
  for (const o of orders.data ?? []) {
    const em = String(o.billing?.email ?? (o.user_id && (emailById.get(o.user_id) as any)?.email) ?? '').toLowerCase();
    if (!em) continue;
    const c = map.get(em) ?? { key: em, id: null, email: em, name: `${o.billing?.first_name ?? ''} ${o.billing?.last_name ?? ''}`.trim(), phone: o.billing?.phone ?? '', registered: o.created_at, registeredAccount: false, orders: 0, spent: 0, lastOrder: null };
    c.orders++; if (!['cancelled', 'refunded', 'returned'].includes(o.status)) c.spent += Number(o.total || 0);
    if (!c.name) c.name = `${o.billing?.first_name ?? ''} ${o.billing?.last_name ?? ''}`.trim();
    if (!c.phone) c.phone = o.billing?.phone ?? '';
    if (!c.lastOrder || o.created_at > c.lastOrder) c.lastOrder = o.created_at;
    if (o.created_at < c.registered) c.registered = o.created_at;
    map.set(em, c);
  }
  const now = new Date();
  const blocked = (blocks.data ?? []).filter((b: any) => b.active && (!b.expires_at || new Date(b.expires_at) > now));
  const term = data.q.toLowerCase().trim();
  const rows = [...map.values()].map((c) => ({ ...c, blocked: blocked.some((b: any) => (b.kind === 'email' && b.value === normalizeContact('email', c.email)) || (b.kind === 'phone' && c.phone && b.value === normalizeContact('phone', c.phone))) }))
    .filter((c) => !term || [c.email, c.name, c.phone].some((v) => String(v).toLowerCase().includes(term)))
    .sort((a, b) => String(b.registered).localeCompare(String(a.registered)));
  return { rows };
});

export const updateCustomer = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((i: unknown) => z.object({ id: z.string().guid(), full_name: z.string().max(120), phone: z.string().max(30) }).parse(i)).handler(async ({ data, context }) => {
  const { db, email } = await staff(context as Ctx, 'customers');
  const res = await db.from('profiles').upsert({ id: data.id, full_name: data.full_name, phone: data.phone, updated_at: new Date().toISOString() });
  if (res.error) throw new Error(res.error.message);
  await log(db, context as Ctx, email, 'Customer updated', data.full_name);
  return { ok: true };
});

const blockSchema = z.object({
  id: z.string().guid().optional(),
  kind: z.enum(['phone', 'email', 'both']),
  phone: z.string().max(40).default(''),
  email: z.string().max(200).default(''),
  public_reason: z.string().max(300).default(''),
  internal_note: z.string().max(2000).default(''),
  expires_at: z.string().nullable().default(null),
});

export const listBlocked = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((i: unknown) => z.object({ q: z.string().max(100).default('') }).parse(i)).handler(async ({ data, context }) => {
  const { db } = await staff(context as Ctx, 'blocked');
  let q = db.from('blocked_contacts').select('*').order('created_at', { ascending: false }).limit(1000);
  const term = data.q.replace(/[^\w@.+\- ]/g, '').trim();
  if (term) q = q.or(`value.ilike.%${term}%,display_value.ilike.%${term}%,public_reason.ilike.%${term}%`);
  const res = await q;
  if (res.error) throw new Error(res.error.message);
  return { rows: res.data ?? [] };
});

export const saveBlocked = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((i: unknown) => blockSchema.parse(i)).handler(async ({ data, context }) => {
  const { db, email } = await staff(context as Ctx, 'blocked');
  const common = { public_reason: data.public_reason, internal_note: data.internal_note, expires_at: data.expires_at || null, active: true, updated_at: new Date().toISOString() };
  if (data.id) {
    await refuseOwnRecord(db, context as Ctx, email, async () => {
    const b = await db.from('blocked_contacts').select('kind,value').eq('id', data.id!).maybeSingle();
    return b.data ? (b.data.kind === 'email' ? { ids: [], emails: [b.data.value], phones: [] } : { ids: [], emails: [], phones: [b.data.value] }) : null;
  }, 'You cannot change a block on your own contact details. Ask the store owner.');
    const res = await db.from('blocked_contacts').update(common).eq('id', data.id).select('display_value').single();
    if (res.error) throw new Error(res.error.message);
    await log(db, context as Ctx, email, 'Block updated', res.data.display_value);
    return { saved: 1 };
  }
  const entries: any[] = [];
  if (data.kind !== 'email') { const v = normalizeContact('phone', data.phone); if (v.length < 6) throw new Error('Please enter a valid phone number.'); entries.push({ kind: 'phone', value: v, display_value: data.phone.trim() }); }
  if (data.kind !== 'phone') { const v = normalizeContact('email', data.email); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) throw new Error('Please enter a valid email address.'); entries.push({ kind: 'email', value: v, display_value: data.email.trim() }); }
  const res = await db.from('blocked_contacts').upsert(entries.map((e) => ({ ...e, ...common, created_by: context.userId, created_by_email: email })), { onConflict: 'kind,value' }).select('id');
  if (res.error) throw new Error(res.error.message);
  await log(db, context as Ctx, email, 'Customer blocked', entries.map((e) => e.display_value).join(', '), { reason: data.public_reason });
  return { saved: res.data?.length ?? 0 };
});

export const unblock = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((i: unknown) => z.object({ id: z.string().guid() }).parse(i)).handler(async ({ data, context }) => {
  const { db, email } = await staff(context as Ctx, 'blocked');
  await refuseOwnRecord(db, context as Ctx, email, async () => {
    const b = await db.from('blocked_contacts').select('kind,value').eq('id', data.id).maybeSingle();
    return b.data ? (b.data.kind === 'email' ? { ids: [], emails: [b.data.value], phones: [] } : { ids: [], emails: [], phones: [b.data.value] }) : null;
  }, 'You cannot change a block on your own contact details. Ask the store owner.');
  const res = await db.from('blocked_contacts').delete().eq('id', data.id).select('display_value').single();
  if (res.error) throw new Error(res.error.message);
  await log(db, context as Ctx, email, 'Customer unblocked', res.data.display_value);
  return { ok: true };
});

export const listActivity = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { db } = await staff(context as Ctx, 'activity');
  const res = await db.from('admin_activity').select('*').order('created_at', { ascending: false }).limit(200);
  return { rows: res.data ?? [] };
});

export type CatCategory = { id: string; name: string; slug: string; parent_id: string | null; image_url: string; sort_order: number; show_on_home?: boolean; description?: string; [k: string]: any };
export type CatProduct = { id: string; name: string; sku: string; price: number; old_price: number | null; stock: string; featured: boolean; image_url: string; category_id: string; brand: string; slug: string; [k: string]: any };
export const getCatalog = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }): Promise<{ categories: CatCategory[]; products: CatProduct[]; brands: any[]; settings: Record<string, any> }> => {
  await authorize(context as Ctx, 'dashboard');
  const c = await loadCatalog();
  return { categories: c.categories as any, products: c.products as any, brands: c.brands, settings: Object.fromEntries(c.site_settings.map((r) => [r['key'], r['value']])) };
});

// Admin-set customer password: stored hashed by the sign-in service, verified with a fresh sign-in, then every other session of that customer is signed out.
export const setCustomerPassword = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((i: unknown) => z.object({ id: z.string().guid(), password: z.string().min(8, 'Use at least 8 characters.').max(72, 'Use at most 72 characters.'), sign_out: z.boolean().default(true) }).parse(i)).handler(async ({ data, context }) => {
  const { db, email } = await staff(context as Ctx, 'customers');
  const staffRow = await db.from('admin_access').select('user_id').eq('user_id', data.id).maybeSingle();
  if (staffRow.data) throw new Error('This is an admin account. Change admin passwords from the admin account itself.');
  const user = await db.auth.admin.getUserById(data.id);
  if (user.error || !user.data.user?.email) throw new Error('Customer account not found.');
  // Confirming the email too: the admin vouches for the account, so an unconfirmed sign-up can log in with the new password at once.
  const upd = await db.auth.admin.updateUserById(data.id, { password: data.password, email_confirm: true });
  if (upd.error) throw new Error(/weak|pwned|leak/i.test(upd.error.message) ? 'This password is too common or weak. Choose a stronger one.' : 'Could not update the password.');
  // Confirm the new password really signs in, using a throwaway client so no browser session is touched.
  const { createClient } = await import('@supabase/supabase-js');
  const probe = createClient(process.env['SUPABASE_URL']!, (process.env['SUPABASE_PUBLISHABLE_KEY'] ?? process.env['SUPABASE_ANON_KEY'])!, { auth: { persistSession: false, autoRefreshToken: false } });
  const check = await probe.auth.signInWithPassword({ email: user.data.user.email, password: data.password });
  if (check.error) throw new Error(/banned/i.test(check.error.message) ? 'Password saved, but this customer is blocked. Unblock the customer to let them sign in.' : 'Password saved, but the sign-in check failed. Try again.');
  if (data.sign_out) { const r = await db.rpc('revoke_user_sessions', { _user: data.id }); if (r.error) throw new Error('Password changed, but old sessions could not be signed out.'); }
  else await probe.auth.signOut({ scope: 'local' });
  await log(db, context as Ctx, email, 'Customer password changed', user.data.user.email, { signed_out_sessions: data.sign_out });
  return { ok: true };
});

/** Permanently removes orders (Super Admin only). Reports and overview read checkout_orders, so their totals drop at once.
 * Goods that never left (pending/confirmed/processing) get their tracked stock back; shipped or returned stock stays manual. */
export const deleteOrders = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((i: unknown) => z.object({ ids: z.array(z.string().guid()).min(1).max(200), confirm: z.literal('DELETE') }).parse(i)).handler(async ({ data, context }) => {
  const access = await authorize(context as Ctx, 'orders');
  if ((access as any)?.role !== 'super_admin') throw new Error('Only a Super Admin can delete orders.');
  const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
  const email = String((context as Ctx).claims?.email ?? '');
  const before = await db.from('checkout_orders').select('id,status,order_number').in('id', data.ids);
  if (before.error) throw new Error('Could not load orders.');
  const rows = (before.data ?? []) as { id: string; status: string; order_number: string }[];
  if (!rows.length) return { deleted: 0 };
  const ids = rows.map(r => r.id);
  await (await import('@/lib/order-stock.server')).syncCancelledStock(db, rows.filter(r => ['pending', 'confirmed', 'processing'].includes(r.status)), 'cancelled');
  const returns = await db.from('return_requests').select('id').in('order_id', ids);
  const returnIds = (returns.data ?? []).map((r: any) => r.id as string);
  if (returnIds.length) { await db.from('return_history').delete().in('return_id', returnIds); await db.from('return_requests').delete().in('id', returnIds); }
  await db.from('order_status_history').delete().in('order_id', ids);
  await db.from('incomplete_orders').update({ converted_order_id: null }).in('converted_order_id', ids);
  await db.from('admin_notifications').delete().eq('section', 'orders').in('target', ids);
  await db.from('catalog_items').delete().eq('kind', 'invoices').in('id', ids);
  const res = await db.from('checkout_orders').delete().in('id', ids).select('id');
  if (res.error) throw new Error('Could not delete the orders.');
  await db.from('admin_activity').insert({ actor: context.userId, actor_email: email, action: 'Orders deleted', target: rows.map(r => r.order_number).join(', '), details: { count: res.data?.length ?? 0 } });
  return { deleted: res.data?.length ?? 0 };
});
