import { createFileRoute } from '@tanstack/react-router';
import { InquiryInbox } from '@/components/admin/inquiry-inbox';

export const Route = createFileRoute('/admin/price-requests')({
  head: () => ({ meta: [
    { title: 'Request for Price | Captain Marine Admin' },
    { name: 'description', content: 'Review and follow up product price requests received by Captain Marine.' },
    { property: 'og:title', content: 'Request for Price | Captain Marine Admin' },
    { property: 'og:description', content: 'Captain Marine product price request inbox.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
  ] }), component: PriceRequests,
});
function PriceRequests() { return <InquiryInbox priceOnly />; }