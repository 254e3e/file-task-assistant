import { ManagementList } from '@/components/admin/management-list';
import { createFileRoute } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { History } from 'lucide-react';
import { listActivity } from '@/lib/admin/admin.functions';
import { PageHeader, Panel, Empty, TableSkeleton, Tone, fmtDate } from '@/components/admin/kit';

export const Route = createFileRoute('/admin/activity')({
  head: () => ({ meta: [{ title: 'Activity Logs | Captain Marine Admin' }, { name: 'description', content: 'Record of administrator actions.' }, { property: 'og:title', content: 'Activity Logs | Captain Marine Admin' }, { property: 'og:description', content: 'Record of administrator actions.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }] }),
  component: () => <ManagementList section="activity" />,
});
