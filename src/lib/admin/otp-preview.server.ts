// Development-only simulation. Never reads or writes an administrator/customer record.
import { getRequest, useSession } from '@tanstack/react-start/server';
const DEMO_CODE = '246810';
type State = { kind: string; attempts: number; expires: number; sentAt: number; verified: boolean };
export async function previewAdminRecovery(data: { action: string; kind: string; code?: string | undefined; value?: string | undefined; confirm?: string | undefined }) {
  const host = new URL(getRequest().url).hostname;
  if (!import.meta.env.DEV || !(host === 'localhost' || host === '127.0.0.1' || host.startsWith('id-preview--'))) throw new Error('Preview simulation is unavailable.');
  const session = await useSession<{ recovery?: State }>({ name: 'cm_admin_preview_recovery', password: process.env['SUPABASE_SERVICE_ROLE_KEY'] ?? '', maxAge: 900, cookie: { httpOnly: true, secure: true, sameSite: 'none', path: '/' } });
  const row = session.data.recovery, time = Date.now();
  if (data.action === 'request') {
    if (row && time - row.sentAt < 60000) throw new Error('Please wait 60 seconds before requesting another code.');
    await session.update({ recovery: { kind: data.kind, attempts: 0, expires: time + 300000, sentAt: time, verified: false } });
    return { ok: true as const, stage: 'otp', resendAfter: 60, demoCode: DEMO_CODE };
  }
  if (!row || row.kind !== data.kind || row.expires <= time) throw new Error('This recovery session has expired. Request a new code.');
  if (data.action === 'verify') {
    if (row.verified) throw new Error('This code has already been used.');
    if (row.attempts >= 5) throw new Error('Too many incorrect codes. Request a new code.');
    if (data.code !== DEMO_CODE) { await session.update({ recovery: { ...row, attempts: row.attempts + 1 } }); throw new Error('That code is incorrect. Check it and try again.'); }
    await session.update({ recovery: { ...row, verified: true, expires: time + 300000 } });
    return { ok: true as const, stage: 'verified', resendAfter: 0, demoCode: DEMO_CODE };
  }
  if (!row.verified) throw new Error('Verify the email code before changing credentials.');
  if (data.value !== data.confirm) throw new Error('The confirmation does not match.');
  if (data.kind === 'username' && !/^[A-Za-z0-9_.-]{3,40}$/.test(data.value ?? '')) throw new Error('Use 3–40 letters, numbers, dots, underscores or hyphens.');
  if (data.kind === 'password' && (!(data.value ?? '').match(/[a-z]/) || !(data.value ?? '').match(/[A-Z]/) || !(data.value ?? '').match(/[0-9]/) || (data.value ?? '').length < 8)) throw new Error('Use 8–72 characters, including uppercase, lowercase and a number.');
  await session.clear();
  return { ok: true as const, stage: 'complete', resendAfter: 0, demoCode: DEMO_CODE };
}
