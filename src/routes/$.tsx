import { createFileRoute } from "@tanstack/react-router";
import { servePage } from "@/legacy/serve";
import { StorefrontDocument } from '@/components/storefront-document';

export const Route = createFileRoute("/$")({
  component: StorefrontDocument,
  head: ({ params }) => {
    const page = (params._splat ?? 'Shop').split('/').filter(Boolean).join(' — ').replace(/-/g, ' ');
    const title = `${page} | Captain Marine`;
    const description = `Captain Marine ${page}: marine equipment, orders and customer services.`;
    return { meta: [{ title }, { name: 'description', content: description }, { property: 'og:title', content: title }, { property: 'og:description', content: description }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }] };
  },
  server: {
    handlers: {
      GET: ({ request }) => { const url=new URL(request.url); return servePage(url.pathname,url.searchParams); },
    },
  },
});
