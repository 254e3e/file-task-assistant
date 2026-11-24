// Server-only storage for admin sign-in blocks and single-use recovery links (existing submission_limits table).
import { getRequest } from '@tanstack/react-start/server';
import { activeFailures, blockedUntil, isLoginBlocked, loginBlockKey, LOGIN_BLOCK_PREFIX, RECOVERY_USED_PREFIX } from './login-guard';

export function requestIp() {
  const h = getRequest().headers;
  return String(h.get('cf-connecting-ip') || h.get('x-forwarded-for')?.split(',').pop() || 'unknown').trim().slice(0, 100) || 'unknown';
}
export function requestOrigin() {
  try { return new URL(getRequest().url).origin; } catch { return ''; }
}
export function recoverySecret() {
  return process.env['SUPABASE_SERVICE_ROLE_KEY'] ?? '';
}
async function admin() { return (await import('@/integrations/supabase/client.server')).supabaseAdmin as any; }

export async function loginFailures(ip: string) {
  const db = await admin();
  const r = await db.from('submission_limits').select('attempts,window_start').eq('key', loginBlockKey(ip)).maybeSingle();
  if (r.error) throw new Error('Sign-in is temporarily unavailable.');
  return activeFailures(Number(r.data?.attempts ?? 0), r.data?.window_start);
}
export async function deviceBlocked(ip: string) { return isLoginBlocked(await loginFailures(ip)); }
export async function recordLoginFailure(ip: string) {
  const db = await admin(); const next = (await loginFailures(ip)) + 1;
  const w = await db.from('submission_limits').upsert({ key: loginBlockKey(ip), attempts: next, window_start: new Date().toISOString() });
  if (w.error) throw new Error('Sign-in is temporarily unavailable.');
  return next;
}
export async function clearLoginFailures(ip: string) {
  const db = await admin(); await db.from('submission_limits').delete().eq('key', loginBlockKey(ip));
}
export type LoginBlock = { ip: string; failures: number; at: string; until: string };
export async function listLoginBlocks(): Promise<LoginBlock[]> {
  const db = await admin();
  const r = await db.from('submission_limits').select('key,attempts,window_start').like('key', LOGIN_BLOCK_PREFIX + '%').order('window_start', { ascending: false }).limit(200);
  if (r.error) throw new Error('Unable to load blocked devices.');
  return (r.data ?? []).map((x: any) => ({ ip: String(x.key).slice(LOGIN_BLOCK_PREFIX.length), failures: activeFailures(Number(x.attempts), x.window_start), at: x.window_start, until: blockedUntil(x.window_start).toISOString() })).filter((x: any) => isLoginBlocked(x.failures));
}
export async function recoveryUsed(nonce: string) {
  const db = await admin(); const r = await db.from('submission_limits').select('key').eq('key', RECOVERY_USED_PREFIX + nonce).maybeSingle();
  if (r.error) throw new Error('Unable to check this link.');
  return Boolean(r.data);
}
/** Claims the link once; a second claim fails on the primary key. */
export async function claimRecovery(nonce: string) {
  const db = await admin(); const r = await db.from('submission_limits').insert({ key: RECOVERY_USED_PREFIX + nonce, attempts: 1, window_start: new Date().toISOString() });
  if (r.error) throw new Error('This link has already been used. Request a new one from the login page.');
}
