import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { decideDeviceApproval, readDeviceApproval } from '@/lib/admin/devices.functions';
import { Button } from '@/components/ui/button';
import captainMarineLogo from '@/assets/imported/images-captain-marine-logo.jpg.asset.json';

export const Route = createFileRoute('/admin-device-approve')({
  ssr: false,
  validateSearch: (s: Record<string, unknown>) => z.object({ token: z.string().max(600).catch('') }).parse(s),
  head: () => ({ meta: [
    { title: 'Review Admin Device | Captain Marine' },
    { name: 'description', content: 'Approve or block a device asking for Captain Marine admin access.' },
    { name: 'robots', content: 'noindex, nofollow' },
    { property: 'og:title', content: 'Review Admin Device | Captain Marine' },
    { property: 'og:description', content: 'Secure device review page for Captain Marine administrators.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' },
  ] }),
  component: ApproveDevice,
});

type Info = Awaited<ReturnType<typeof readDeviceApproval>>;
const DONE: Record<string, string> = {
  approve: 'Device approved. It can now open the admin login page.',
  reject: 'Request rejected. The device still cannot open the admin login page.',
  block: 'Device and its IP address blocked. Future attempts are recorded as blocked.',
};

function ApproveDevice() {
  const { token } = Route.useSearch();
  const read = useServerFn(readDeviceApproval), decide = useServerFn(decideDeviceApproval);
  const [info, setInfo] = useState<Info | null>(null), [loadErr, setLoadErr] = useState('');
  const [busy, setBusy] = useState(''), [err, setErr] = useState(''), [done, setDone] = useState('');
  useEffect(() => {
    if (token.length < 10) { setLoadErr('This link is missing its security code.'); return; }
    read({ data: { token } }).then(setInfo).catch(e => { const m = (e as Error)?.message ?? ''; setLoadErr(m && !m.startsWith('[') ? m : 'This link is invalid or has expired.'); });
  }, [token]);
  async function act(action: 'approve' | 'reject' | 'block') {
    if (busy) return; setBusy(action); setErr('');
    try { await decide({ data: { token, action } }); setDone(DONE[action] ?? 'Saved.'); }
    catch (e) { setErr((e as Error).message || 'Unable to save. Try again.'); } finally { setBusy(''); }
  }
  const rows: [string, string][] = info ? [['Device', `${info.browser} on ${info.os} (${info.device_type})`], ['IP address', info.ip], ['Approximate location', info.location], ['Requested', new Date(info.requested_at).toLocaleString()], ['Attempts', String(info.attempts)]] : [];
  return (
    <div className="admin-login relative isolate">
      <div className="admin-login-form relative w-full max-w-md rounded-lg border">
        <div className="admin-login-brand"><img src={captainMarineLogo.url} alt="Captain Marine Hardware Trading FZE" width={1600} height={533} /></div>
        <div className="admin-login-heading"><h1 className="text-2xl font-semibold">{done ? 'Saved' : 'Review admin device'}</h1>
          {!done && info && <p className="mt-2 text-sm text-muted-foreground">This device tried to open the admin login page. Approve it only if you recognise it.</p>}</div>
        {loadErr ? <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive">{loadErr}</p>
        : done ? <p role="status" className="flex gap-2 rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm"><CheckCircle2 className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />{done}</p>
        : !info ? <div className="flex justify-center py-6"><Loader2 className="h-6 w-6 animate-spin text-primary" aria-label="Checking link" /></div>
        : <>
          <dl className="divide-y rounded-lg border text-sm">{rows.map(([k, v]) => <div key={k} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-3 px-3 py-2"><dt className="text-muted-foreground">{k}</dt><dd className="min-w-0 break-words font-semibold">{v}</dd></div>)}</dl>
          {err && <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive">{err}</p>}
          <div className="grid gap-2">
            <Button className="admin-login-submit h-12 w-full" disabled={!!busy} onClick={() => act('approve')}>{busy === 'approve' && <Loader2 className="h-4 w-4 animate-spin" />}Approve this device</Button>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" disabled={!!busy} onClick={() => act('reject')}>{busy === 'reject' && <Loader2 className="h-4 w-4 animate-spin" />}Reject</Button>
              <Button variant="destructive" disabled={!!busy} onClick={() => act('block')}>{busy === 'block' && <Loader2 className="h-4 w-4 animate-spin" />}Block</Button>
            </div>
          </div>
        </>}
      </div>
    </div>
  );
}
