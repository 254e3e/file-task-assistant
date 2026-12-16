import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { MonitorSmartphone, ShieldBan } from 'lucide-react';
import { listAdminDevices, unblockAdminIp, updateAdminDevice, updateDeviceProtection } from '@/lib/admin/devices.functions';
import { PageHeader, Panel, Empty, TableSkeleton, fmtDate } from '@/components/admin/kit';
import { Button } from '@/components/ui/button';

export const Route = createFileRoute('/admin/devices')({
  head: () => ({ meta: [
    { title: 'Device Access | Captain Marine Admin' },
    { name: 'description', content: 'Approve, reject or block devices asking to open the Captain Marine admin login page.' },
    { property: 'og:title', content: 'Device Access | Captain Marine Admin' },
    { property: 'og:description', content: 'Admin device approval and access requests.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' },
  ] }),
  component: Devices,
});

type Tab = 'pending' | 'approved' | 'rejected' | 'blocked';
type Action = 'approve' | 'reject' | 'block' | 'revoke' | 'unblock';
const TABS: { key: Tab; label: string }[] = [{ key: 'pending', label: 'Pending' }, { key: 'approved', label: 'Approved' }, { key: 'rejected', label: 'Rejected' }, { key: 'blocked', label: 'Blocked' }];
const tabOf = (status: string): Tab => status === 'revoked' ? 'rejected' : (status as Tab);

function Devices() {
  const setProtection = useServerFn(updateDeviceProtection);
  const list = useServerFn(listAdminDevices), update = useServerFn(updateAdminDevice), unblockIp = useServerFn(unblockAdminIp), qc = useQueryClient();
  const q = useQuery({ queryKey: ['admin', 'devices'], queryFn: () => list(), refetchInterval: 30000, retry: false });
  const [tab, setTab] = useState<Tab>('pending'), [busy, setBusy] = useState('');
  const devices = q.data?.devices ?? [];
  const shown = devices.filter(d => tabOf(d.status) === tab);
  async function act(id: string, action: Action) {
    if (busy) return;
    if (action === 'block' && !confirm('Block this device and its IP address? Approved devices on the same IP keep working.')) return;
    if (action === 'revoke' && !confirm('Remove admin access from this device? It will need approval again.')) return;
    setBusy(id + action);
    try {
      await update({ data: { id, action, blockIp: action === 'block' } });
      await Promise.all([qc.invalidateQueries({ queryKey: ['admin', 'devices'] }), qc.invalidateQueries({ queryKey: ['admin', 'notifications'] })]);
      toast.success({ approve: 'Device approved', reject: 'Request rejected', block: 'Device blocked', revoke: 'Access removed', unblock: 'Device unblocked' }[action]);
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(''); }
  }
  async function freeIp(ip: string) {
    try { await unblockIp({ data: { ip } }); await qc.invalidateQueries({ queryKey: ['admin', 'devices'] }); toast.success('IP address unblocked'); }
    catch (e) { toast.error((e as Error).message); }
  }
  const btn = (id: string, action: Action, label: string, variant: 'default' | 'outline' | 'destructive' = 'outline') =>
    <Button key={action} size="sm" variant={variant} disabled={!!busy} onClick={() => act(id, action)}>{label}</Button>;
  return <div>
    <PageHeader title="Device Access" subtitle="Only approved devices can open the admin login page. Other devices see “page not found” and appear here as requests." crumbs={[{ label: 'Device Access' }]} />
    <Panel title="Admin Device Access Protection" className="mb-5">
      <p className="mb-3 text-sm text-muted-foreground">Control whether devices require administrator approval before accessing the Admin Login page. Username, password and permissions always remain required.</p>
      <label className="flex items-center gap-3"><input type="checkbox" role="switch" aria-label="Admin Device Access Protection" checked={q.data?.protectionEnabled !== false} disabled={!q.data || !!busy} onChange={async e => {
        const enabled = e.target.checked; setBusy('protection');
        try { await setProtection({ data: { enabled } }); await qc.invalidateQueries({ queryKey: ['admin', 'devices'] }); toast.success(`Device protection ${enabled ? 'ON' : 'OFF'}`); }
        catch (error) { toast.error((error as Error).message); } finally { setBusy(''); }
      }} /><span>Protection {q.data?.protectionEnabled === false ? 'OFF — credentials still required' : 'ON'}</span></label>
    </Panel>
    <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Device status">
      {TABS.map(t => { const n = devices.filter(d => tabOf(d.status) === t.key).length; return <Button key={t.key} role="tab" aria-selected={tab === t.key} variant={tab === t.key ? 'default' : 'outline'} onClick={() => setTab(t.key)}>{t.label} ({n})</Button>; })}
    </div>
    <Panel title={TABS.find(t => t.key === tab)?.label + ' devices'} icon={<MonitorSmartphone className="h-4 w-4" />}>
      {q.isLoading ? <TableSkeleton rows={3} /> : q.error ? <p className="text-sm text-destructive">{(q.error as Error).message}</p> : !shown.length ? <Empty title="No devices here" /> :
        <ul className="divide-y">{shown.map(d => <li key={d.id} className="grid gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
          <div className="min-w-0">
            <p className="font-semibold">{d.browser} on {d.os} · {d.device_type}{d.current && <span className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">This device</span>}{d.status === 'revoked' && <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs">Access removed</span>}</p>
            <p className="break-words text-sm text-muted-foreground">IP {d.ip}{d.ip_blocked ? ' (blocked)' : ''} · {d.location}</p>
            <p className="text-sm text-muted-foreground">Requested {fmtDate(d.requested_at)} · Last attempt {fmtDate(d.last_seen_at)} · {d.attempts} {d.attempts === 1 ? 'attempt' : 'attempts'}</p>
            {d.approved_at && d.status === 'approved' && <p className="text-sm text-muted-foreground">Approved {fmtDate(d.approved_at)}{d.decided_by ? ` by ${d.decided_by}` : ''}</p>}
            {d.status !== 'approved' && d.status !== 'pending' && d.decided_at && <p className="text-sm text-muted-foreground">Changed {fmtDate(d.decided_at)}{d.decided_by ? ` by ${d.decided_by}` : ''}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            {d.status === 'pending' && [btn(d.id, 'approve', 'Approve', 'default'), btn(d.id, 'reject', 'Reject'), btn(d.id, 'block', 'Block', 'destructive')]}
            {d.status === 'approved' && !d.current && [btn(d.id, 'revoke', 'Revoke access'), btn(d.id, 'block', 'Block', 'destructive')]}
            {(d.status === 'rejected' || d.status === 'revoked') && [btn(d.id, 'approve', 'Approve', 'default'), btn(d.id, 'block', 'Block', 'destructive')]}
            {d.status === 'blocked' && [btn(d.id, 'approve', 'Approve', 'default'), btn(d.id, 'unblock', 'Unblock')]}
          </div>
        </li>)}</ul>}
    </Panel>
    {!!q.data?.blockedIps.length && <Panel title="Blocked IP addresses" icon={<ShieldBan className="h-4 w-4" />} className="mt-5">
      <ul className="divide-y">{q.data.blockedIps.map(b => <li key={b.ip} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3"><div className="min-w-0"><p className="break-all font-semibold">{b.ip}</p><p className="text-sm text-muted-foreground">Blocked {fmtDate(b.blocked_at)}{b.blocked_by ? ` by ${b.blocked_by}` : ''}</p></div><Button variant="outline" size="sm" onClick={() => freeIp(b.ip)}>Unblock</Button></li>)}</ul>
    </Panel>}
  </div>;
}
