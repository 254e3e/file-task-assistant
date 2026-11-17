import { createFileRoute } from '@tanstack/react-router';
import { StorefrontDocument } from '@/components/storefront-document';
import { servePage } from '@/legacy/serve';

export const Route = createFileRoute('/get-a-quote')({
  component: StorefrontDocument,
  head: () => ({ meta: [
    { title: 'Get A Quote | Captain Marine UAE' },
    { name: 'description', content: 'Request a quote for genuine marine equipment and spare parts from Captain Marine UAE.' },
    { property: 'og:title', content: 'Get A Quote | Captain Marine UAE' },
    { property: 'og:description', content: 'Request a quote for genuine marine equipment and spare parts from Captain Marine UAE.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  server: { handlers: { GET: ({ request }) => {
    const url = new URL(request.url);
    return servePage(url.pathname, url.searchParams);
  } } },
});