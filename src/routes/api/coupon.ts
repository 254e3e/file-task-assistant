import { createFileRoute } from '@tanstack/react-router';
import { couponDiscount } from '@/lib/checkout';
import { loadCatalog } from '@/lib/catalog-store';
import { resolveCartLine } from '@/lib/product-variations';

// Checks a coupon code for the checkout page; reveals only validity and discount.
export const Route = createFileRoute('/api/coupon')({
  server: { handlers: { POST: async ({ request }) => {
    if (request.headers.get('origin') !== new URL(request.url).origin) return Response.json({ message: 'Invalid origin.' }, { status: 403 });
    const body = await request.json().catch(() => ({})) as { code?: string; items?: { id: string; qty: number }[] };
    const cat = await loadCatalog(); const products = new Map(cat.products.map((p) => [String(p['id']), p]));
    const subtotal = (Array.isArray(body.items) ? body.items.slice(0, 100) : []).reduce((a, it) => a + (resolveCartLine(products, String(it?.id))?.price ?? 0) * Math.max(0, Math.min(999, Math.floor(Number(it?.qty) || 0))), 0);
    const code = String(body.code ?? '').trim().slice(0, 40).replace(/[%_]/g, '');
    if (!code) return Response.json({ message: 'Enter a coupon code.' }, { status: 400 });
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { data } = await supabaseAdmin.from('coupons').select('*').ilike('code', code).maybeSingle();
    const r = couponDiscount(data as any, subtotal);
    if ('error' in r) return Response.json({ message: r.error }, { status: 400 });
    return Response.json({ code: code.toUpperCase(), discount: r.discount, label: data!.kind === 'percent' ? `${data!.value}% off` : `AED ${data!.value} off` });
  } } },
});
