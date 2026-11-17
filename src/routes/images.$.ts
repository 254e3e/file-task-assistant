import { createFileRoute } from '@tanstack/react-router';
import media from '@/lib/imported-media.json';
import { imageAssets } from '@/lib/storefront-performance';

export const Route = createFileRoute('/images/$')({ server: { handlers: { GET: ({ params }) => {
  const path = `/images/${params._splat ?? ''}`;
  const url = imageAssets[path]?.display.url ?? (media as Record<string,string>)[path];
  return url ? new Response(null, { status: 302, headers: { Location: url } }) : new Response('Not found', { status: 404 });
} } } });