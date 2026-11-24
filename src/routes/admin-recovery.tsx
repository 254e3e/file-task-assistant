import { createFileRoute, Link } from '@tanstack/react-router';
import { useEffect, useState, type FormEvent } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { CheckCircle2, Eye, EyeOff, Loader2, LockKeyhole, UserRound } from 'lucide-react';
import { checkAdminRecovery, completeAdminRecovery } from '@/lib/admin/recovery.functions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import captainMarineLogo from '@/assets/imported/images-captain-marine-logo.jpg.asset.json';

export const Route = createFileRoute('/admin-recovery')({
  ssr: false,
  validateSearch: (s: Record<string, unknown>) => z.object({ token: z.string().max(600).catch('') }).parse(s),
  head: () => ({ meta: [
    { title: 'Admin Account Recovery | Captain Marine' },
    { name: 'description', content: 'Set a new Captain Marine admin password or username from a recovery email.' },
    { name: 'robots', content: 'noindex, nofollow' },
    { property: 'og:title', content: 'Admin Account Recovery | Captain Marine' },
    { property: 'og:description', content: 'Secure recovery page for Captain Marine administrators.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' },
  ] }),
  component: Recovery,
});

function Recovery() {
  const { token } = Route.useSearch();
  const check = useServerFn(checkAdminRecovery), complete = useServerFn(completeAdminRecovery);
  const [info, setInfo] = useState<null | { kind: 'password' | 'username'; username: string }>(null);
  const [loadErr, setLoadErr] = useState('');
  const [value, setValue] = useState(''), [confirm, setConfirm] = useState(''), [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false), [err, setErr] = useState(''), [done, setDone] = useState<null | { kind: string; username: string }>(null);
  useEffect(() => {
    if (token.length < 10) { setLoadErr('This link is missing its security code. Request a new one from the admin login page.'); return; }
    check({ data: { token } }).then(setInfo).catch(e => { const m = (e as Error)?.message ?? ''; setLoadErr(m && !m.startsWith('[') ? m : 'This link is invalid or expired. Request a new one from the admin login page.'); });
  }, [token]);
  async function submit(e: FormEvent) {
    e.preventDefault(); if (busy || !info) return; setErr('');
    if (info.kind === 'password' && value !== confirm) { setErr('The two passwords do not match.'); return; }
    setBusy(true);
    try { setDone(await complete({ data: info.kind === 'password' ? { token, password: value } : { token, username: value } })); }
    catch (e) { setErr((e as Error).message || 'Unable to save. Try again.'); } finally { setBusy(false); }
  }
  const isPw = info?.kind === 'password';
  return (
    <div className="admin-login relative isolate">
      <form onSubmit={submit} aria-busy={busy} className="admin-login-form relative w-full max-w-md rounded-lg border">
        <div className="admin-login-brand"><img src={captainMarineLogo.url} alt="Captain Marine Hardware Trading FZE" width={1600} height={533} /></div>
        <div className="admin-login-heading"><h1 className="text-2xl font-semibold">{done ? 'Saved' : isPw ? 'Set a new password' : info ? 'Set a new username' : 'Admin account recovery'}</h1>
          {info && !done && <p className="mt-2 text-sm text-muted-foreground">Account: <b>{info.username || '—'}</b></p>}</div>
        {loadErr ? <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive">{loadErr}</p>
        : done ? <p role="status" className="flex gap-2 rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm"><CheckCircle2 className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />{done.kind === 'password' ? 'Your new password is saved. The old password no longer works.' : `Your new username is “${done.username}”. The old username no longer works.`}</p>
        : !info ? <div className="flex justify-center py-6"><Loader2 className="h-6 w-6 animate-spin text-primary" aria-label="Checking link" /></div>
        : <>
          <div className="space-y-2"><Label htmlFor="rv-new">{isPw ? 'New password' : 'New username'}</Label><div className="relative">{isPw ? <LockKeyhole className="login-field-icon" aria-hidden="true" /> : <UserRound className="login-field-icon" aria-hidden="true" />}<Input id="rv-new" required minLength={isPw ? 8 : 3} maxLength={isPw ? 200 : 40} autoComplete={isPw ? 'new-password' : 'username'} type={isPw && !show ? 'password' : 'text'} placeholder={isPw ? 'At least 8 characters' : 'Letters, numbers, . _ -'} disabled={busy} value={value} onChange={e => setValue(e.target.value)} className="h-12 bg-card/80 pl-11 pr-12" />{isPw && <Button type="button" variant="ghost" size="icon" className="absolute right-1 top-1 h-10 w-10" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(v => !v)}>{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</Button>}</div></div>
          {isPw && <div className="space-y-2"><Label htmlFor="rv-confirm">Confirm new password</Label><div className="relative"><LockKeyhole className="login-field-icon" aria-hidden="true" /><Input id="rv-confirm" required minLength={8} maxLength={200} autoComplete="new-password" type={show ? 'text' : 'password'} disabled={busy} value={confirm} onChange={e => setConfirm(e.target.value)} className="h-12 bg-card/80 pl-11" /></div></div>}
          {err && <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive">{err}</p>}
          <Button type="submit" className="admin-login-submit h-12 w-full" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{busy ? 'Saving…' : isPw ? 'Save new password' : 'Save new username'}</Button>
        </>}
        <div className="admin-login-recovery"><Link to="/admin" className="text-sm font-semibold text-primary underline underline-offset-4">Go to admin login</Link></div>
      </form>
    </div>
  );
}
