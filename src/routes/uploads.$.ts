import { createFileRoute } from '@tanstack/react-router';
import { UPLOAD_PATH, WATERMARK_PREFIX, sizedKey } from '@/lib/watermark';

// Public image delivery for admin-uploaded catalog images (private bucket, read via server).
// When the watermark is on, the watermarked copy is served at the same URL and the original stays private.
export const Route = createFileRoute('/uploads/$')({
  server: { handlers: { GET: async ({ params, request }) => {
    const path = String(params._splat ?? '');
    if (!UPLOAD_PATH.test(path)) return new Response('Not found', { status: 404 });
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { watermarkDeliveryEnabled } = await import('@/lib/watermark.server');
    const bucket = supabaseAdmin.storage.from('catalog-images');
    // Optional ?w= serves a smaller copy for listings; falls back to the full file if resizing is unavailable.
    const w = Number(new URL(request.url).searchParams.get('w'));
    const width = [200, 400, 700, 1200].includes(w) ? w : 0;
    const read = async (key: string) => {
      let res = width ? await bucket.download(key, { transform: { width, quality: 75, resize: 'contain' } }) : null;
      // Hosts without on-the-fly resizing use the listing copy drawn once in the admin's browser.
      if (width && (!res || res.error || !res.data)) res = await bucket.download(sizedKey(width, key));
      if (!res || res.error || !res.data) res = await bucket.download(key);
      return res.error || !res.data ? null : res.data;
    };
    const file = ((await watermarkDeliveryEnabled(supabaseAdmin)) ? await read(WATERMARK_PREFIX + path) : null) ?? await read(path);
    if (!file) return new Response('Not found', { status: 404 });
    // Versioned listing addresses (?v=watermark version) may be kept a day; plain addresses only 10 minutes, so watermark changes show quickly.
    const versioned = new URL(request.url).searchParams.has('v');
    return new Response(file, { headers: { 'content-type': file.type || 'image/jpeg', 'cache-control': versioned ? 'public, max-age=86400' : 'public, max-age=600, stale-while-revalidate=600', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox" } });
  } } },
});
