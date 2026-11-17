import { createFileRoute } from '@tanstack/react-router';

// Public image delivery for admin-uploaded catalog images (private bucket, read via server).
export const Route = createFileRoute('/uploads/$')({
  server: { handlers: { GET: async ({ params }) => {
    const path = String(params._splat ?? '');
    if (!/^[\w-]+\/[\w-]+\.(jpe?g|png|webp|gif)$/.test(path)) return new Response('Not found', { status: 404 });
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const res = await supabaseAdmin.storage.from('catalog-images').download(path);
    if (res.error || !res.data) return new Response('Not found', { status: 404 });
    return new Response(res.data, { headers: { 'content-type': res.data.type || 'image/jpeg', 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox" } });
  } } },
});
