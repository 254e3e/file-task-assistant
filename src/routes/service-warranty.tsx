import { createFileRoute } from '@tanstack/react-router';
import { StorefrontDocument } from '@/components/storefront-document';
import { servePage } from '@/legacy/serve';

export const Route = createFileRoute('/service-warranty')({
  component: StorefrontDocument,
  head: () => ({ meta: [
    { title: 'Service / Warranty Request | Captain Marine UAE' },
    { name: 'description', content: 'Request service or submit a warranty claim for marine equipment from Captain Marine UAE.' },
    { property: 'og:title', content: 'Service / Warranty Request | Captain Marine UAE' },
    { property: 'og:description', content: 'Request service or submit a warranty claim for marine equipment from Captain Marine UAE.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  server: { handlers: { GET: ({ request }) => {
    const url = new URL(request.url);
    return servePage(url.pathname, url.searchParams);
  } } },
});