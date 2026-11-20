import { createFileRoute } from '@tanstack/react-router';
import { submitInquiry } from '@/lib/service-inquiry.server';
export const Route = createFileRoute('/api/public/service-inquiry')({ server: { handlers: { POST: ({ request }) => submitInquiry(request) } } });