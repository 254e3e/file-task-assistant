import { createFileRoute } from '@tanstack/react-router';
import { StorefrontDocument } from '@/components/storefront-document';
import { servePage } from '@/legacy/serve';

const description = 'Store pickup, UAE delivery (free on orders of AED 1,000 or more) and international shipping by quotation from Captain Marine UAE.';

export const Route = createFileRoute('/shipping-delivery')({
  component: StorefrontDocument,
  head: () => ({ meta: [
    { title: 'Shipping & Delivery | Captain Marine UAE' },
    { name: 'description', content: description },
    { property: 'og:title', content: 'Shipping & Delivery | Captain Marine UAE' },
    { property: 'og:description', content: description },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  server: { handlers: { GET: ({ request }) => {
    const url = new URL(request.url);
    return servePage(url.pathname, url.searchParams);
  } } },
});
