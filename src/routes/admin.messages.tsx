import { createFileRoute, redirect } from '@tanstack/react-router';
// Contact messages now live in Customer Inquiries; keep old links working.
export const Route = createFileRoute('/admin/messages')({ beforeLoad: () => { throw redirect({ to: '/admin/inquiries' }); } });
