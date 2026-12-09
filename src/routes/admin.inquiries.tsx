import { createFileRoute } from '@tanstack/react-router';
import { InquiryInbox } from '@/components/admin/inquiry-inbox';
export const Route = createFileRoute('/admin/inquiries')({ head: () => ({ meta: [{ title: 'Customer Inquiries | Captain Marine Admin' }, { name: 'description', content: 'View and follow up every Captain Marine website form submission.' }, { property: 'og:title', content: 'Customer Inquiries | Captain Marine Admin' }, { property: 'og:description', content: 'Captain Marine customer inquiries.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }] }), component: InquiryInbox });

