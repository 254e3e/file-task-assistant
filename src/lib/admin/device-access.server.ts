// Server-only storage and checks for admin device approval (catalog_items kind 'admin_devices', shared by both hosting versions).
import { getRequest, setResponseHeader } from '@tanstack/react-start/server';
import {
  DEVICE_PROTECTION_ID, deviceProtectionEnabled,
  ATTEMPT_LOG_GAP_MS, DEVICE_COOKIE, DEVICE_KIND, DEVICE_STATE_ID, IP_BLOCK_PREFIX, actionAllowed, deviceCookieHeader, gateDecision, nextStatus,
  parseDeviceCookie, parseUserAgent, randomHex, randomToken, readCookie, sameText, sha256Hex, signApprovalToken,
  type DeviceAction, type DeviceRecord,
} from './device-access';

async function db() { return (await import('@/integrations/supabase/client.server')).supabaseAdmin as any; }
const now = () => new Date().toISOString();

export function requestDetails(request: Request) {
  const h = request.headers;
  const ip = String(h.get('cf-connecting-ip') || h.get('x-forwarded-for')?.split(',').pop() || 'unknown').trim().slice(0, 100) || 'unknown';
  const user_agent = String(h.get('user-agent') ?? '').slice(0, 400);
  const cf = (request as unknown as { cf?: Record<string, unknown> }).cf;
  const place = cf ? [cf['city'], cf['region'], cf['country']].filter(v => typeof v === 'string' && v).join(', ') : '';
  const country = String(h.get('cf-ipcountry') ?? '').replace(/[^A-Z]/gi, '').slice(0, 2);
  const location = place || (country && country !== 'XX' && country !== 'T1' ? country : '') || 'Unknown';
  return { ip, user_agent, location, ...parseUserAgent(user_agent) };
}

type Found = { id: string; record: DeviceRecord };
async function readRow(id: string) {
  const r = await (await db()).from('catalog_items').select('data').eq('kind', DEVICE_KIND).eq('id', id).maybeSingle();
  if (r.error) throw new Error('Admin access check is temporarily unavailable.');
  return (r.data?.data ?? null) as Record<string, any> | null;
}
async function writeRow(id: string, data: Record<string, unknown>) {
  const r = await (await db()).from('catalog_items').upsert({ kind: DEVICE_KIND, id, data, updated_at: now() });
  if (r.error) throw new Error('Unable to save the device.');
}
async function deleteRow(id: string) { await (await db()).from('catalog_items').delete().eq('kind', DEVICE_KIND).eq('id', id); }

/** The device this browser proved with its secret cookie, or null. */
export async function cookieDevice(request: Request): Promise<Found | null> {
  const parsed = parseDeviceCookie(readCookie(request.headers.get('cookie'), DEVICE_COOKIE));
  if (!parsed) return null;
  const record = await readRow(parsed.id) as DeviceRecord | null;
  if (!record?.token_hash || !sameText(record.token_hash, await sha256Hex(parsed.secret))) return null;
  return { id: parsed.id, record };
}
export async function isBootstrapped() { return Boolean((await readRow(DEVICE_STATE_ID))?.['bootstrapped']); }
export async function protectionEnabled() { return deviceProtectionEnabled(await readRow(DEVICE_PROTECTION_ID)); }
export async function setDeviceProtection(enabled: boolean, actor: { id: string; email: string }) {
  const previous = await protectionEnabled();
  await writeRow(DEVICE_PROTECTION_ID, { enabled, updated_by: actor.id, updated_at: now() });
  await securityLog('Admin access: device protection changed', 'Device protection', { previous, enabled }, actor);
}
async function ipIsBlocked(ip: string) { return Boolean(await readRow(IP_BLOCK_PREFIX + ip)); }

export async function securityLog(action: string, target: string, details: Record<string, unknown>, actor?: { id?: string; email?: string }) {
  await (await db()).from('admin_activity').insert({ actor: actor?.id ?? null, actor_email: actor?.email ?? '', action, target, details });
}
const deviceLabel = (r: Pick<DeviceRecord, 'device_type' | 'browser' | 'os'>) => `${r.browser} on ${r.os} (${r.device_type})`;
const logDetails = (id: string, r: DeviceRecord) => ({ device_id: id, ip: r.ip, device: deviceLabel(r), location: r.location });

async function newDevice(request: Request, status: DeviceRecord['status']) {
  const id = randomHex(16), secret = randomToken(32), at = now();
  const d = requestDetails(request);
  const record: DeviceRecord = { status, token_hash: await sha256Hex(secret), ip: d.ip, device_type: d.device_type, browser: d.browser, os: d.os, location: d.location, user_agent: d.user_agent, requested_at: at, last_seen_at: at, attempts: 1 };
  await writeRow(id, record);
  return { id, record, cookie: deviceCookieHeader(`${id}.${secret}`) };
}

const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
async function emailOwner(request: Request, id: string, record: DeviceRecord) {
  const client = await db();
  const allowed = await client.rpc('allow_submission', { _key: 'admin-device-mail' });
  if (allowed.error || !allowed.data) return 'skipped';
  const nonce = randomToken(18);
  await writeRow(id, { ...record, approve_nonce: nonce });
  const origin = new URL(request.url).origin;
  const link = `${origin}/admin-device-approve?token=${encodeURIComponent(await signApprovalToken(process.env['SUPABASE_SERVICE_ROLE_KEY'] ?? '', id, nonce))}`;
  const rows = [['Device', deviceLabel(record)], ['IP address', record.ip], ['Approximate location', record.location], ['Time', new Date(record.requested_at).toUTCString()]];
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>New device asking for admin access</title></head><body style="margin:0;background:#F3F5F6;color:#202B33;font-family:Arial,Helvetica,sans-serif;line-height:1.6"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="padding:24px 8px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:auto;background:#FFFFFF;border:1px solid #E3E8EB;border-top:5px solid #ED7818;border-radius:8px"><tr><td style="padding:24px"><h1 style="margin:0 0 8px;font-size:20px">New device asking for admin access</h1><p style="margin:0 0 16px;color:#63717B">A device that is not approved tried to open the admin login page. It was shown a “page not found” screen. Review it below; nothing changes unless you approve it.</p><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows.map(([k, v]) => `<tr><td style="padding:8px 0;border-bottom:1px solid #E3E8EB;color:#63717B;font-size:13px">${esc(k)}</td><td style="padding:8px 0;border-bottom:1px solid #E3E8EB;font-weight:700">${esc(v)}</td></tr>`).join('')}</table><p style="margin:20px 0"><a href="${esc(link)}" style="display:inline-block;background:#ED7818;color:#FFFFFF;padding:10px 16px;border-radius:4px;font-weight:700;text-decoration:none">Review this device</a></p><p style="margin:0;color:#63717B;font-size:13px">The link works for 24 hours. If you do not recognise this device, open the link and choose Block, or simply ignore this email.</p></td></tr></table></td></tr></table></body></html>`;
  const text = `New device asking for admin access\n\n${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\nReview it (link works for 24 hours): ${link}`;
  try {
    const { loadCatalog, setting } = await import('@/lib/catalog-store');
    const { resolveBusinessContact } = await import('@/lib/business-contact');
    const to = resolveBusinessContact(setting<Record<string, unknown>>(await loadCatalog(), 'contact') ?? {}).email;
    const res = await client.functions.invoke('send-admin-recovery-email', { body: { to, subject: 'Captain Marine — New device asking for admin access', html, text } });
    return res.error ? 'not_configured' : String((res.data as any)?.status ?? 'failed');
  } catch { return 'not_configured'; }
}

/** Lovable editor previews (not the published site) skip the device gate; sign-in still applies. */
// Uses only the address the request actually reached: a visitor-supplied X-Forwarded-Host must never open the admin gate.
function isEditorPreview(request: Request) {
  const host = new URL(request.url).host.toLowerCase();
  return host.startsWith('id-preview--') || host.endsWith('.lovableproject.com') || host.startsWith('localhost');
}

export type GateResult = { allow: boolean; setCookie?: string };
/** Decides whether this request may load an admin page, recording every refused attempt. */
export async function gateAdminPage(request: Request): Promise<GateResult> {
  if (isEditorPreview(request)) return { allow: true };
  if (!(await protectionEnabled())) return { allow: true };
  const d = requestDetails(request);
  const [found, bootstrapped, ipBlocked] = await Promise.all([cookieDevice(request), isBootstrapped(), ipIsBlocked(d.ip)]);
  const decision = gateDecision({ device: found?.record ?? null, ipBlocked, bootstrapped });
  const at = now(), atMs = Date.now();
  if (decision === 'allow') {
    if (found && atMs - new Date(found.record.last_seen_at).getTime() > 3600e3) await writeRow(found.id, { ...found.record, last_seen_at: at, ip: d.ip });
    if (!found) { const created = await newDevice(request, 'pending'); return { allow: true, setCookie: created.cookie }; }
    return { allow: true };
  }
  if (found) {
    const quiet = found.record.last_logged_at && atMs - new Date(found.record.last_logged_at).getTime() < ATTEMPT_LOG_GAP_MS;
    const record: DeviceRecord = { ...found.record, attempts: Number(found.record.attempts || 0) + 1, last_seen_at: at, ip: d.ip, ...(quiet ? {} : { last_logged_at: at }) };
    await writeRow(found.id, record);
    if (!quiet) await securityLog(decision === 'blocked' ? 'Admin access: blocked attempt' : 'Admin access: unauthorized attempt', deviceLabel(record), { ...logDetails(found.id, record), status: record.status, attempts: record.attempts });
    return { allow: false };
  }
  const client = await db();
  const allowed = await client.rpc('allow_submission', { _key: (decision === 'blocked' ? 'admin-device-blocked:' : 'admin-device:') + d.ip });
  if (allowed.error || !allowed.data) return { allow: false };
  if (decision === 'blocked') { await securityLog('Admin access: blocked attempt', d.ip, { ip: d.ip, device: deviceLabel(d), location: d.location, reason: 'blocked IP address' }); return { allow: false }; }
  const created = await newDevice(request, 'pending');
  const record = { ...created.record, last_logged_at: at };
  await writeRow(created.id, record);
  await client.from('admin_notifications').insert({ section: 'accounts', title: `New device asking for admin access: ${deviceLabel(record)}`, target: '/admin/devices' });
  const email = await emailOwner(request, created.id, record);
  await securityLog('Admin access: new device request', deviceLabel(record), { ...logDetails(created.id, record), email_status: email });
  return { allow: false, setCookie: created.cookie };
}

const checked = new WeakMap<Request, Promise<boolean>>();
/** Throws unless the calling browser is an approved device (or no device has ever been approved yet). */
export async function assertApprovedDevice() {
  const request = getRequest();
  let p = checked.get(request);
  if (!p) {
    p = (async () => {
      if (isEditorPreview(request)) return true;
      if (!(await protectionEnabled())) return true;
      const [found, bootstrapped, ipBlocked] = await Promise.all([cookieDevice(request), isBootstrapped(), ipIsBlocked(requestDetails(request).ip)]);
      return gateDecision({ device: found?.record ?? null, ipBlocked, bootstrapped }) === 'allow';
    })();
    checked.set(request, p);
  }
  if (!(await p)) throw new Error('This device is not approved for admin access.');
}

/** Before any device is approved, the first staff member to sign in makes their browser the first approved device. */
export async function approveFirstDevice(actor: { id: string; email: string }) {
  if (!(await protectionEnabled())) return;
  if (await isBootstrapped()) return;
  const request = getRequest();
  let found: { id: string; record: DeviceRecord; cookie?: string } | null = await cookieDevice(request);
  if (!found) { const created = await newDevice(request, 'pending'); found = created; setResponseHeader('set-cookie', created.cookie); }
  const at = now();
  const record: DeviceRecord = { ...found.record, status: 'approved', approved_at: at, decided_at: at, decided_by: actor.email || 'first admin sign-in' };
  await writeRow(found.id, record);
  await writeRow(DEVICE_STATE_ID, { bootstrapped: true, at, by: actor.email });
  checked.delete(request);
  await securityLog('Admin access: device approved', deviceLabel(record), { ...logDetails(found.id, record), reason: 'first approved device (signed in before any device was approved)' }, actor);
}

export type DeviceRow = DeviceRecord & { id: string; current: boolean; ip_blocked: boolean };
export async function listDevices() {
  const request = getRequest();
  const [rows, mine] = await Promise.all([
    (await db()).from('catalog_items').select('id,data').eq('kind', DEVICE_KIND).limit(2000),
    cookieDevice(request),
  ]);
  if (rows.error) throw new Error('Unable to load devices.');
  const all = (rows.data ?? []) as { id: string; data: any }[];
  const blockedIps = all.filter(r => r.id.startsWith(IP_BLOCK_PREFIX)).map(r => ({ ip: String(r.data?.ip ?? r.id.slice(IP_BLOCK_PREFIX.length)), blocked_at: String(r.data?.blocked_at ?? ''), blocked_by: String(r.data?.blocked_by ?? '') }));
  const ipSet = new Set(blockedIps.map(b => b.ip));
  const devices: DeviceRow[] = all.filter(r => r.id !== DEVICE_STATE_ID && r.id !== DEVICE_PROTECTION_ID && !r.id.startsWith(IP_BLOCK_PREFIX)).map(r => {
    const { token_hash: _t, approve_nonce: _n, ...rest } = r.data as DeviceRecord;
    return { ...(rest as DeviceRecord), token_hash: '', id: r.id, current: r.id === mine?.id, ip_blocked: ipSet.has(String(r.data?.ip)) };
  }).sort((a, b) => String(b.last_seen_at || b.requested_at).localeCompare(String(a.last_seen_at || a.requested_at)));
  return { devices, blockedIps, protectionEnabled: await protectionEnabled() };
}

const LOG_NAMES: Record<DeviceAction, string> = { approve: 'Admin access: device approved', reject: 'Admin access: device rejected', block: 'Admin access: device blocked', revoke: 'Admin access: device access revoked', unblock: 'Admin access: device unblocked' };
export async function applyDeviceAction(id: string, action: DeviceAction, actor: { id?: string; email: string }, opts: { blockIp?: boolean; via?: string } = {}) {
  if (id === DEVICE_STATE_ID || id.startsWith(IP_BLOCK_PREFIX)) throw new Error('Device not found.');
  const record = await readRow(id) as DeviceRecord | null;
  if (!record) throw new Error('Device not found.');
  if (!actionAllowed(action, record.status)) throw new Error('This change is not possible for the device in its current state.');
  if ((action === 'revoke' || action === 'block') && opts.via !== 'email') {
    const mine = await cookieDevice(getRequest());
    if (mine?.id === id) throw new Error('You cannot remove access from the device you are using now.');
  }
  const at = now();
  const { approve_nonce: _n, ...rest } = record;
  const next: DeviceRecord = { ...rest, status: nextStatus(action), decided_at: at, decided_by: actor.email, ...(action === 'approve' ? { approved_at: at } : {}) };
  await writeRow(id, next);
  if (action === 'block' && opts.blockIp && record.ip && record.ip !== 'unknown') await writeRow(IP_BLOCK_PREFIX + record.ip, { ip: record.ip, blocked_at: at, blocked_by: actor.email, device_id: id });
  if (action === 'unblock') { if (await readRow(IP_BLOCK_PREFIX + record.ip)) await deleteRow(IP_BLOCK_PREFIX + record.ip); }
  if (action === 'approve' && !(await isBootstrapped())) await writeRow(DEVICE_STATE_ID, { bootstrapped: true, at, by: actor.email });
  await securityLog(LOG_NAMES[action], deviceLabel(record), { ...logDetails(id, record), ...(opts.blockIp ? { ip_blocked: true } : {}), ...(opts.via ? { via: opts.via } : {}) }, actor);
}

export async function unblockIp(ip: string, actor: { id?: string; email: string }) {
  await deleteRow(IP_BLOCK_PREFIX + ip);
  await securityLog('Admin access: IP address unblocked', ip, { ip }, actor);
}

/** Device details for a signed email link, only while the link's one-time code still matches. */
export async function readApprovalDevice(deviceId: string, nonce: string) {
  const record = await readRow(deviceId) as DeviceRecord | null;
  if (!record?.approve_nonce || !sameText(record.approve_nonce, nonce)) return null;
  return record;
}
