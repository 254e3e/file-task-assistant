import { createFileRoute, Link } from '@tanstack/react-router';
import { useEffect, useState, type FormEvent } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { adminOtpRecovery } from '@/lib/admin/otp-recovery.functions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import captainMarineLogo from '@/assets/imported/images-captain-marine-logo.jpg.asset.json';

export const Route = createFileRoute('/admin-recovery')({
  ssr: false,
  // Retain old link shape, but old signed-link grants no longer authorize credential changes.
  validateSearch: (s: Record<string, unknown>) => ({ token: typeof s['token'] === 'string' ? s['token'] : '' }),
  head: () => ({ meta: [
    { title: 'Admin Account Recovery | Captain Marine' },
    { name: 'description', content: 'Recover your Captain Marine admin username or password through email verification.' },
    { name: 'robots', content: 'noindex, nofollow' },
    { property: 'og:title', content: 'Admin Account Recovery | Captain Marine' },
    { property: 'og:description', content: 'Separate email verification for administrator username and password recovery.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
  ] }),
  component: Recovery,
});
function Recovery() {
  const recover = useServerFn(adminOtpRecovery);
  const [kind, setKind] = useState<'username' | 'password' | null>(null);
  const [stage, setStage] = useState('select'), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [code, setCode] = useState(''), [value, setValue] = useState(''), [confirm, setConfirm] = useState('');
  const [wait, setWait] = useState(0), [expires, setExpires] = useState(0), [demoCode, setDemoCode] = useState('');
  useEffect(() => {
    if (!wait && !expires) return;
    const timer = setInterval(() => { setWait(n => Math.max(0, n - 1)); setExpires(n => Math.max(0, n - 1)); }, 1000);
    return () => clearInterval(timer);
  }, [wait > 0, expires > 0]);
  async function run(action: 'request' | 'verify' | 'complete') {
    if (!kind || busy) return; setBusy(true); setError('');
    try {
      if (action === 'complete' && value !== confirm) throw new Error('The confirmation does not match.');
      const result = await recover({ data: { kind, action, ...(action === 'verify' ? { code } : {}), ...(action === 'complete' ? { value, confirm } : {}) } });
      setStage(result.stage);
      if (action === 'request') { setWait(result.resendAfter); setExpires(300); setCode(''); }
      setDemoCode(result.demoCode);
    } catch (e) { setError((e as Error).message || 'Unable to complete recovery. Please try again.'); }
    finally { setBusy(false); }
  }
  function submit(e: FormEvent) { e.preventDefault(); void run(stage === 'otp' ? 'verify' : stage === 'verified' ? 'complete' : 'request'); }
  return <div className="admin-login relative isolate">
    <form onSubmit={submit} aria-busy={busy} className="admin-login-form relative w-full max-w-md rounded-lg border">
      <div className="admin-login-brand"><img src={captainMarineLogo.url} alt="Captain Marine Hardware Trading FZE" width={1600} height={533} /></div>
      <div className="admin-login-heading"><h1 className="text-2xl font-semibold">{stage === 'complete' ? kind === 'password' ? 'Password Successfully Reset!' : 'Username Successfully Updated!' : stage === 'otp' ? 'Verify Email OTP' : stage === 'verified' ? kind === 'password' ? 'Set New Password' : 'Set New Username' : 'Forgot Username / Password?'}</h1></div>
      {demoCode && <p role="status" className="rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm">Preview-only demonstration. No email is sent and no administrator credentials are changed. Demo code: {demoCode}</p>}
      {stage === 'select' ? <>
        <p className="text-sm text-muted-foreground">Choose a separate recovery operation. A six-digit verification code will be sent only to the registered primary administrator email.</p>
        <Button type="button" variant={kind === 'username' ? 'default' : 'outline'} aria-pressed={kind === 'username'} onClick={() => setKind('username')}>Change Username</Button>
        <Button type="button" variant={kind === 'password' ? 'default' : 'outline'} aria-pressed={kind === 'password'} onClick={() => setKind('password')}>Reset Password</Button>
        <Button type="submit" disabled={!kind || busy}>{busy ? 'Sending…' : 'Send Verification Code'}</Button>
      </> : stage === 'otp' ? <>
        <p className="text-sm text-muted-foreground">Enter the code from the primary administrator email. Code expires in {Math.floor(expires / 60)}:{String(expires % 60).padStart(2, '0')}.</p>
        <div className="space-y-2"><Label htmlFor="admin-otp">6-digit verification code</Label><Input id="admin-otp" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} /></div>
        <Button type="submit" disabled={busy || !expires}>{busy ? 'Verifying…' : 'Verify Code'}</Button>
        <Button type="button" variant="outline" disabled={busy || wait > 0} onClick={() => void run('request')}>{wait ? `Resend in ${wait}s` : 'Resend Code'}</Button>
      </> : stage === 'verified' ? <>
        <div className="space-y-2"><Label htmlFor="recovery-value">{kind === 'password' ? 'New Password' : 'New Username'}</Label><Input id="recovery-value" required autoComplete={kind === 'password' ? 'new-password' : 'username'} type={kind === 'password' ? 'password' : 'text'} minLength={kind === 'password' ? 8 : 3} maxLength={kind === 'password' ? 72 : 40} value={value} onChange={e => setValue(e.target.value)} /></div>
        <div className="space-y-2"><Label htmlFor="recovery-confirm">{kind === 'password' ? 'Confirm New Password' : 'Confirm New Username'}</Label><Input id="recovery-confirm" required autoComplete={kind === 'password' ? 'new-password' : 'username'} type={kind === 'password' ? 'password' : 'text'} value={confirm} onChange={e => setConfirm(e.target.value)} /></div>
        <p className="text-sm text-muted-foreground">{kind === 'password' ? 'Use 8–72 characters with uppercase, lowercase and a number. Existing sessions will be revoked.' : 'Use 3–40 letters, numbers, dots, underscores or hyphens.'}</p>
        <Button type="submit" disabled={busy}>{busy ? 'Saving…' : kind === 'password' ? 'Save New Password' : 'Save New Username'}</Button>
      </> : <p role="status" className="text-sm">Return to login and sign in manually with your updated credentials.</p>}
      {error && <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
      <div className="admin-login-recovery"><Link to="/admin">Back to Login</Link></div>
    </form>
  </div>;
}
