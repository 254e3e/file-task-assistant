import { createFileRoute } from '@tanstack/react-router';
import { registerCustomer } from '@/lib/customer-registration.server';

export const Route = createFileRoute('/api/customer-registration')({ server: { handlers: {
  POST: ({ request }) => registerCustomer(request),
} } });