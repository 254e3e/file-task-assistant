import { createFileRoute } from '@tanstack/react-router';

// Public image delivery for admin-uploaded catalog images (private bucket, read via server).
export const Route = createFileRoute('/uploads/$')({
  server: { handlers: { GET: async ({ params, request }) => {
    const path = String(params._splat ?? '');
    if (!/^[\w-]+\/[\w-]+\.(jpe?g|png|webp|gif)$/.test(path)) return new Response('Not found', { status: 404 });
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    // Optional ?w= serves a smaller copy for listings; falls back to the original if resizing is unavailable.
    const w = Number(new URL(request.url).searchParams.get('w'));
    const width = [200, 400, 700].includes(w) ? w : 0;
    let res = width ? await supabaseAdmin.storage.from('catalog-images').download(path, { transform: { width, quality: 75, resize: 'contain' } }) : null;
    if (!res || res.error || !res.data) res = await supabaseAdmin.storage.from('catalog-images').download(path);
    if (res.error || !res.data) return new Response('Not found', { status: 404 });
    return new Response(res.data, { headers: { 'content-type': res.data.type || 'image/jpeg', 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox" } });
  } } },
});
