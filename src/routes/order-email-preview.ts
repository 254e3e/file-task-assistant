import { createFileRoute } from '@tanstack/react-router';
import { render } from '@react-email/render';
import { createElement } from 'react';
import { OrderEmail } from '@/lib/email-templates/order-confirmation';
import { calculateOrder, checkoutSchema } from '@/lib/checkout';

export const Route = createFileRoute('/order-email-preview')({
  head: () => ({ meta: [{ title: 'Order Email Preview | Captain Marine' }, { name: 'description', content: 'Preview Captain Marine customer order confirmations and owner new-order emails.' }, { property: 'og:title', content: 'Order Email Preview | Captain Marine' }, { property: 'og:description', content: 'Sample invoice-style order emails from Captain Marine.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }, { name: 'robots', content: 'noindex' }] }),
  server: { handlers: { GET: async ({ request }) => {
    const owner = new URL(request.url).searchParams.get('type') === 'owner';
    const order = { ...calculateOrder(checkoutSchema.parse({ submission_id: '00000000-0000-4000-8000-000000000001', billing: { first_name: 'Sample', last_name: 'Customer', country: 'United Arab Emirates', address: 'Sample Marina Street', city: 'Dubai', phone: '+971501234567', email: 'customer@example.com' }, shipping_method: 'delivery', payment_method: 'cod', items: [{ id: 'p-anchor', qty: 1 }, { id: 'p-lifejacket', qty: 2 }] })), order_number: 'CM-SAMPLE-PREVIEW' };
    const html = await render(createElement(OrderEmail, { order, owner }));
    return new Response(html.replace('<body', '<body').replace('</body>', '<p style="text-align:center;font-family:Arial">SAMPLE — no email sent · <a href="/order-email-preview">Customer email</a> · <a href="/order-email-preview?type=owner">Owner email</a> · <a href="/">Back to shop</a></p></body>'), { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
  } } },
});