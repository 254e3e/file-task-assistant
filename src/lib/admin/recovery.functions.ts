import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { adminUsername } from './login-schema';
import { authorize } from './access';
import { signRecoveryToken, verifyRecoveryToken, type RecoveryKind } from './login-guard';

const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
function recoveryEmail(title: string, intro: string, rows: { username: string; link: string; label: string }[], ip: string) {
  const items = rows.map(r => `<tr><td style="padding:14px 0;border-bottom:1px solid #E3E8EB"><div style="font-size:13px;color:#63717B">Username</div><div style="font-size:16px;font-weight:700">${esc(r.username)}</div></td><td align="right" style="padding:14px 0;border-bottom:1px solid #E3E8EB"><a href="${esc(r.link)}" style="display:inline-block;background:#ED7818;color:#FFFFFF;padding:10px 16px;border-radius:4px;font-weight:700;text-decoration:none">${esc(r.label)}</a></td></tr>`).join('');
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title></head><body style="margin:0;background:#F3F5F6;color:#202B33;font-family:Arial,Helvetica,sans-serif;line-height:1.6"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="padding:24px 8px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:auto;background:#FFFFFF;border:1px solid #E3E8EB;border-top:5px solid #ED7818;border-radius:8px"><tr><td style="padding:28px 28px"><div style="font-size:14px;font-weight:700;color:#ED7818">CAPTAIN MARINE UAE</div><h1 style="margin:10px 0 8px;font-size:24px">${esc(title)}</h1><p style="margin:0 0 12px">${esc(intro)}</p>${items ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">${items}</table>` : ''}<p style="margin:20px 0 0;font-size:13px;color:#63717B">Links work once and expire in 30 minutes. After you save, the old ${title.toLowerCase().includes('username') ? 'username' : 'password'} stops working. If you did not request this, ignore this email.<br>Requested from device address: ${esc(ip)}</p></td></tr></table></td></tr></table></body></html>`;
  const text = `${title}\n\n${intro}\n\n${rows.map(r => `${r.username}: ${r.link}`).join('\n')}\n\nLinks work once and expire in 30 minutes. If you did not request this, ignore this email.\nDevice address: ${ip}`;
  return { html, text };
}

async function officialEmail() {
  const { loadCatalog, setting } = await import('@/lib/catalog-store');
  const { resolveBusinessContact } = await import('@/lib/business-contact');
  return resolveBusinessContact(setting<Record<string, unknown>>(await loadCatalog(), 'contact') ?? {}).email;
}

export const requestAdminRecovery = createServerFn({ method: 'POST' }).inputValidator((v: unknown) => z.object({ kind: z.enum(['password', 'username']), username: z.string().trim().max(40).default('') }).parse(v)).handler(async ({ data }) => {
  const guard = await import('./login-guard.server');
  const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
  const ip = guard.requestIp(), origin = guard.requestOrigin(), secret = guard.recoverySecret();
  const allowed = await db.rpc('allow_submission', { _key: 'admin-recovery:' + ip });
  if (allowed.error) throw new Error('Recovery is temporarily unavailable.');
  if (!allowed.data) throw new Error('Too many requests from this device. Try again in an hour.');
  const kind = data.kind as RecoveryKind;
  const active = await db.from('admin_access').select('user_id').eq('active', true);
  if (active.error) throw new Error('Recovery is temporarily unavailable.');
  const activeIds = new Set((active.data ?? []).map((r: any) => r.user_id));
  let names = await db.from('admin_login_names').select('user_id,username');
  if (names.error) throw new Error('Recovery is temporarily unavailable.');
  let accounts = (names.data ?? []).filter((r: any) => activeIds.has(r.user_id));
  let intro: string;
  if (kind === 'password') {
    const wanted = adminUsername.safeParse(data.username);
    accounts = wanted.success ? accounts.filter((r: any) => r.username === wanted.data) : [];
    intro = accounts.length ? 'Someone asked to reset the admin password for the account below. Open the button to choose a new password.' : `Someone asked to reset the admin password for “${data.username.slice(0, 40)}”, but no active admin account uses that username. No change can be made from this email.`;
  } else intro = 'Someone asked for the admin username. The active admin accounts are listed below; open a button to choose a new username for that account.';
  const rows = [];
  for (const a of accounts) rows.push({ username: a.username, label: kind === 'password' ? 'Set new password' : 'Set new username', link: `${origin}/admin-recovery?token=${encodeURIComponent(await signRecoveryToken(secret, a.user_id, kind))}` });
  const title = kind === 'password' ? 'Admin password reset' : 'Admin username reminder';
  const { html, text } = recoveryEmail(title, intro, rows, ip);
  const to = await officialEmail();
  let status = 'not_configured';
  try {
    const res = await db.functions.invoke('send-admin-recovery-email', { body: { to, subject: `Captain Marine — ${title}`, html, text } });
    status = res.error ? 'not_configured' : String((res.data as any)?.status ?? 'failed');
  } catch { status = 'not_configured'; }
  await db.from('admin_activity').insert({ action: kind === 'password' ? 'Admin password reset requested' : 'Admin username reminder requested', target: kind === 'password' ? data.username.slice(0, 40) : 'all admin accounts', details: { ip, email_status: status } });
  const masked = to.replace(/^(.).*(@.*)$/, '$1•••$2');
  return { status: status === 'accepted' ? 'sent' as const : status === 'not_configured' ? 'not_configured' as const : 'failed' as const, to: masked };
});

async function readToken(token: string) {
  const guard = await import('./login-guard.server');
  const claims = await verifyRecoveryToken(guard.recoverySecret(), token);
  if (!claims || await guard.recoveryUsed(claims.n)) throw new Error('This link is invalid, expired or already used. Request a new one from the admin login page.');
  const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
  const [access, name] = await Promise.all([db.from('admin_access').select('active').eq('user_id', claims.u).maybeSingle(), db.from('admin_login_names').select('username').eq('user_id', claims.u).maybeSingle()]);
  if (access.error || !access.data?.active) throw new Error('This admin account is not active.');
  return { claims, username: String(name.data?.username ?? ''), db, guard };
}

export const checkAdminRecovery = createServerFn({ method: 'POST' }).inputValidator((v: unknown) => z.object({ token: z.string().min(10).max(600) }).parse(v)).handler(async ({ data }) => {
  const { claims, username } = await readToken(data.token);
  return { kind: claims.k, username };
});

export const completeAdminRecovery = createServerFn({ method: 'POST' }).inputValidator((v: unknown) => z.object({ token: z.string().min(10).max(600), password: z.string().min(8, 'Use at least 8 characters.').max(200).optional(), username: adminUsername.optional() }).parse(v)).handler(async ({ data }) => {
  const { claims, username, db, guard } = await readToken(data.token);
  if (claims.k === 'password' && !data.password) throw new Error('Enter a new password.');
  if (claims.k === 'username') {
    if (!data.username) throw new Error('Enter a new username.');
    const taken = await db.from('admin_login_names').select('user_id').eq('username', data.username).maybeSingle();
    if (taken.error) throw new Error('Unable to check username.');
    if (taken.data && taken.data.user_id !== claims.u) throw new Error('That username is already in use.');
  }
  await guard.claimRecovery(claims.n);
  if (claims.k === 'password') {
    const r = await db.auth.admin.updateUserById(claims.u, { password: data.password! });
    if (r.error) throw new Error('Unable to save the new password. Request a new link and try again.');
  } else {
    const r = await db.from('admin_login_names').upsert({ user_id: claims.u, username: data.username! });
    if (r.error) throw new Error('Unable to save the new username. Request a new link and try again.');
  }
  const ip = guard.requestIp();
  await guard.clearLoginFailures(ip);
  await db.from('admin_activity').insert({ actor: claims.u, action: claims.k === 'password' ? 'Admin password reset from email' : 'Admin username changed from email', target: claims.k === 'password' ? username : `${username} → ${data.username}`, details: { ip } });
  return { kind: claims.k, username: claims.k === 'username' ? data.username! : username };
});

export const listAdminLoginBlocks = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  await authorize(context, 'accounts');
  return (await import('./login-guard.server')).listLoginBlocks();
});

export const unblockAdminLogin = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((v: unknown) => z.object({ ip: z.string().min(1).max(100) }).parse(v)).handler(async ({ data, context }) => {
  await authorize(context, 'accounts');
  const guard = await import('./login-guard.server');
  await guard.clearLoginFailures(data.ip);
  const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
  await db.from('admin_activity').insert({ actor: context.userId, action: 'Admin login device unblocked', target: data.ip });
  return { ok: true };
});
