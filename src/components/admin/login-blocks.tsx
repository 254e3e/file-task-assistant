import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { ShieldBan } from 'lucide-react';
import { toast } from 'sonner';
import { Panel } from '@/components/admin/kit';
import { Button } from '@/components/ui/button';
import { listAdminLoginBlocks, unblockAdminLogin } from '@/lib/admin/recovery.functions';

/** Devices blocked for 24 hours after 3 wrong admin passwords, with a manual unblock. */
export function AdminLoginBlocks() {
  const list = useServerFn(listAdminLoginBlocks), unblock = useServerFn(unblockAdminLogin), qc = useQueryClient();
  const q = useQuery({ queryKey: ['admin', 'login-blocks'], queryFn: () => list(), retry: false });
  async function free(ip: string) {
    try { await unblock({ data: { ip } }); await qc.invalidateQueries({ queryKey: ['admin', 'login-blocks'] }); toast.success('Device unblocked'); }
    catch (e) { toast.error((e as Error).message); }
  }
  return <Panel title="Blocked admin login devices" icon={<ShieldBan className="h-4 w-4" />} className="mt-5">
    <p className="mb-3 text-sm text-muted-foreground">After 3 wrong passwords a device is blocked from admin login for 24 hours. A password reset from the email link also unblocks that device.</p>
    {q.isLoading ? <p className="text-sm text-muted-foreground">Loading…</p> : q.error ? <p className="text-sm text-destructive">{(q.error as Error).message}</p> : !q.data?.length ? <p className="text-sm text-muted-foreground">No devices are blocked.</p> :
      <ul className="divide-y">{q.data.map(b => <li key={b.ip} className="flex flex-wrap items-center gap-3 py-3"><div className="min-w-0 flex-1"><p className="break-all font-semibold">{b.ip}</p><p className="text-sm text-muted-foreground">{b.failures} failed attempts · blocked until {new Date(b.until).toLocaleString()}</p></div><Button variant="outline" onClick={() => free(b.ip)}>Unblock</Button></li>)}</ul>}
  </Panel>;
}
