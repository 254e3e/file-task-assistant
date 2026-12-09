import { createFileRoute } from '@tanstack/react-router';
import { submitPriceRequest } from '@/lib/price-request.server';

export const Route = createFileRoute('/api/public/price-request')({
  server: { handlers: { POST: ({ request }) => submitPriceRequest(request) } },
});