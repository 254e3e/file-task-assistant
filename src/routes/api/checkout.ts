import { createFileRoute } from '@tanstack/react-router';
import { calculateOrder, checkoutSchema, CouponError } from '@/lib/checkout';
import { loadCatalog } from '@/lib/catalog-store';
import { customerRequest } from '@/lib/customer-request.server';
import { sendTelegramOrderNotification } from '@/lib/telegram-notify';
import { normalizePhone, normalizeEmail, isBlockActive } from '@/lib/blocklist';
import { checkoutConsentSchema } from '@/lib/checkout-consent';

export const Route = createFileRoute('/api/checkout')({
  server: { handlers: { POST: async ({ request }) => {
    const origin = request.headers.get('origin');
    if (!origin || origin !== new URL(request.url).origin || request.headers.get('sec-fetch-site') === 'cross-site') {
      return Response.json({ message: 'Invalid checkout origin.' }, { status: 403 });
    }
    if (!request.headers.get('content-type')?.includes('application/json')) return new Response(null, { status: 415 });
    try {
      const reader = request.body?.getReader();
      if (!reader) return new Response(null, { status: 400 });
      let size = 0;
      const chunks: Uint8Array[] = [];
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) break;
        size += chunk.value.byteLength;
        if (size > 65536) { await reader.cancel(); return new Response(null, { status: 413 }); }
        chunks.push(chunk.value);
      }
      const bytes = new Uint8Array(size); let offset = 0;
      for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
      const input = JSON.parse(new TextDecoder().decode(bytes));
      const consent = checkoutConsentSchema.safeParse(input);
      if (!consent.success) return Response.json({ message: consent.error.issues[0]?.message }, { status: 400 });
      const parsed = checkoutSchema.safeParse(input);
      if (!parsed.success) return Response.json({ message: parsed.error.issues[0]?.message ?? 'Please check your details.' }, { status: 400 });
      const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
      let coupon = null;
      if (parsed.data.coupon_code) coupon = (await supabaseAdmin.from('coupons').select('*').ilike('code', parsed.data.coupon_code.replace(/[%_]/g, '')).maybeSingle()).data;
      let order;
      try { order = calculateOrder(parsed.data, await loadCatalog(), coupon as any); }
      catch (e) { return Response.json({ message: e instanceof Error ? e.message : 'A selected product is unavailable.' }, { status: e instanceof CouponError ? 400 : 409 }); }
      let account;
      try { account = await customerRequest(request); }
      catch { return Response.json({ message: 'Please sign in again before ordering.' }, { status: 401 }); }
      // Staff may not discount their own orders (coupons or zero-priced items) — checked against every active staff account, email and phone.
      if (order.discount > 0 || order.items.some((i: any) => !(Number(i.price) > 0))) {
        const { sameIdentity, staffCheckoutProblem } = await import('@/lib/admin/self-dealing');
        const staff = await (await import('@/lib/admin/self-dealing.server')).staffIdentity(supabaseAdmin);
        const buyer = { ids: account ? [account.user.id] : [], emails: [order.billing.email, (order.shipping_address as any)?.email, account?.user.email].filter(Boolean) as string[], phones: [order.billing.phone, (order.shipping_address as any)?.phone].filter(Boolean) as string[] };
        const problem = staffCheckoutProblem(sameIdentity(staff, buyer), order as any);
        if (problem) return Response.json({ message: problem }, { status: 403 });
      }
      const phones = [order.billing.phone, (order.shipping_address as any)?.phone].filter(Boolean).map((p) => normalizePhone(String(p))).filter((p) => p.length >= 6);
      const emails = [order.billing.email, (order.shipping_address as any)?.email, account?.user.email].filter(Boolean).map((e) => normalizeEmail(String(e)));
      const ip = request.headers.get('cf-connecting-ip') ?? request.headers.get('x-real-ip') ?? 'unknown';
      const allowed = await supabaseAdmin.rpc('allow_submission', { _key: 'checkout:' + ip });
      if (!allowed.error && allowed.data === false) return Response.json({ message: 'Too many attempts. Please wait a few minutes and try again.' }, { status: 429 });
      const blocks = await supabaseAdmin.from('blocked_contacts').select('kind,value,public_reason,active,expires_at').eq('active', true).or(`and(kind.eq.phone,value.in.(${phones.map((p) => `"${p}"`).join(',') || '""'})),and(kind.eq.email,value.in.(${emails.map((e) => `"${e.replace(/"/g, '')}"`).join(',') || '""'}))`);
      if (blocks.error) throw blocks.error;
      const hit = (blocks.data ?? []).find((b) => isBlockActive(b));
      // Generic reply: never reveal block status or reasons to unauthenticated callers.
      if (hit) return Response.json({ message: 'We could not place this order online. Please contact us to complete your purchase.' }, { status: 422 });
      const existing = await supabaseAdmin.from('checkout_orders').select('id').eq('submission_id', parsed.data.submission_id).maybeSingle();
      if (existing.error) throw existing.error;
      if (existing.data) return Response.json({ message: 'This order has already been received. Please do not submit it again.' }, { status: 409 });
      // Reserve one coupon use before saving, so two orders at the same moment cannot pass the usage limit.
      const reserved = coupon && order.discount ? await reserveCoupon(supabaseAdmin, coupon as any) : null;
      if (reserved === false) return Response.json({ message: 'This coupon has reached its usage limit.' }, { status: 400 });
      const result = await supabaseAdmin.from('checkout_orders').insert({ ...order, user_id: account?.user.id ?? null, order_number: `CM-${crypto.randomUUID().slice(0, 12).toUpperCase()}` }).select().single();
      if (result.error) {
        if (reserved) await releaseCoupon(supabaseAdmin, (coupon as any).id);
        if (result.error.code === '23505') return Response.json({ message: 'This order has already been received. Please do not submit it again.' }, { status: 409 });
        if (/insufficient stock/i.test(result.error.message ?? '')) return Response.json({ message: 'Sorry, there is not enough stock for one of the items in your cart. Please reduce the quantity and try again.' }, { status: 409 });
        throw result.error;
      }
      await supabaseAdmin.from('order_status_history').insert({ order_id: result.data.id, status: result.data.status, note: 'Order placed by customer' });
      await (await import('@/lib/variation-stock.server')).reduceVariationStock(supabaseAdmin, await loadCatalog(), order.items as any);
      await sendTelegramOrderNotification({ ...order, order_number: result.data.order_number, created_at: result.data.created_at, status: result.data.status });
      if (account) {
        const address = order.billing;
        const saved = await account.client.from('customer_addresses').select('id').eq('user_id', account.user.id).eq('street', address.address).eq('city', address.city).limit(1);
        if (!saved.error && !saved.data?.length) await account.client.from('customer_addresses').insert({ user_id: account.user.id, full_name: `${address.first_name} ${address.last_name}`, phone: address.phone, country: address.country, city: address.city, state: address.state, street: address.address, apartment: address.apartment, company: address.company });
      }
      return Response.json({ ...result.data, address: order.shipping_address.address, city: order.shipping_address.city }, { headers: { 'Cache-Control': 'no-store' } });
    } catch (error) {
      console.error('Checkout submission failed', error);
      return Response.json({ message: 'Unable to place your order. Please try again.' }, { status: 500 });
    }
  } } },
});

/** Takes one coupon use only if nobody else changed the count meanwhile; false when the limit is reached. */
async function reserveCoupon(db: any, start: { id: string; used_count: number; max_uses: number | null }): Promise<boolean> {
  let c = start;
  for (let attempt = 0; attempt < 5; attempt++) {
    if (c.max_uses != null && c.used_count >= c.max_uses) return false;
    const r = await db.from('coupons').update({ used_count: c.used_count + 1 }).eq('id', c.id).eq('used_count', c.used_count).select('id');
    if (!r.error && r.data?.length) return true;
    const fresh = await db.from('coupons').select('id,used_count,max_uses').eq('id', c.id).maybeSingle();
    if (!fresh.data) return false;
    c = fresh.data;
  }
  return false;
}

/** Gives back a reserved coupon use when the order could not be saved. */
async function releaseCoupon(db: any, id: string) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const fresh = await db.from('coupons').select('used_count').eq('id', id).maybeSingle();
    const n = Number(fresh.data?.used_count ?? 0); if (n <= 0) return;
    const r = await db.from('coupons').update({ used_count: n - 1 }).eq('id', id).eq('used_count', n).select('id');
    if (!r.error && r.data?.length) return;
  }
}

