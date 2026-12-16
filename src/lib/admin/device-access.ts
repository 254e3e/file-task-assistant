// Pure rules for admin device approval: who may open the admin login page, and the signed email approval link.
export const DEVICE_KIND = 'admin_devices';
export const DEVICE_COOKIE = 'cm_admin_device';
export const DEVICE_STATE_ID = '_state';
export const DEVICE_PROTECTION_ID = '_protection';
export const deviceProtectionEnabled = (data: Record<string, unknown> | null) => data?.['enabled'] !== false;
export const IP_BLOCK_PREFIX = 'ip:';
export const DEVICE_COOKIE_MAX_AGE = 400 * 24 * 60 * 60;
export const APPROVAL_LINK_TTL_MS = 24 * 60 * 60 * 1000;
export const ATTEMPT_LOG_GAP_MS = 15 * 60 * 1000;

export type DeviceStatus = 'pending' | 'approved' | 'rejected' | 'revoked' | 'blocked';
export type DeviceRecord = {
  status: DeviceStatus; token_hash: string; ip: string; device_type: string; browser: string; os: string; location: string;
  user_agent: string; requested_at: string; last_seen_at: string; attempts: number;
  decided_at?: string; decided_by?: string; approved_at?: string; approve_nonce?: string; last_logged_at?: string;
};

/** Paths that show the admin login page or admin panel (not /admin-recovery or /admin-device-approve). */
export const isAdminPagePath = (pathname: string) => pathname === '/admin' || pathname.startsWith('/admin/');

export type GateInput = { device: Pick<DeviceRecord, 'status'> | null; ipBlocked: boolean; bootstrapped: boolean; protectionEnabled?: boolean };
export type GateDecision = 'allow' | 'deny' | 'blocked';
/**
 * Only an approved device may open the admin login page. An approved device wins over an IP block, so the owner is
 * not shut out when a blocked device shares their network. Before the first device is ever approved the page stays
 * open, so the current owner can sign in and become the first approved device.
 */
export function gateDecision({ device, ipBlocked, bootstrapped, protectionEnabled = true }: GateInput): GateDecision {
  if (!protectionEnabled) return 'allow';
  if (device?.status === 'approved') return 'allow';
  if (device?.status === 'blocked' || ipBlocked) return 'blocked';
  return bootstrapped ? 'deny' : 'allow';
}

export type DeviceAction = 'approve' | 'reject' | 'block' | 'revoke' | 'unblock';
const ALLOWED: Record<DeviceAction, DeviceStatus[]> = {
  approve: ['pending', 'rejected', 'revoked', 'blocked'],
  reject: ['pending'],
  block: ['pending', 'approved', 'rejected', 'revoked'],
  revoke: ['approved'],
  unblock: ['blocked'],
};
export const actionAllowed = (action: DeviceAction, status: DeviceStatus) => ALLOWED[action].includes(status);
export const nextStatus = (action: DeviceAction): DeviceStatus =>
  ({ approve: 'approved', reject: 'rejected', block: 'blocked', revoke: 'revoked', unblock: 'rejected' } as const)[action];

export function parseUserAgent(ua: string) {
  const s = String(ua || '');
  const device_type = /iPad|Tablet|PlayBook|Silk|(Android(?!.*Mobile))/i.test(s) ? 'Tablet' : /Mobi|iPhone|iPod|Android|Windows Phone/i.test(s) ? 'Mobile' : s ? 'Desktop' : 'Unknown';
  const browser = /Edg\//.test(s) ? 'Edge' : /OPR\/|Opera/.test(s) ? 'Opera' : /SamsungBrowser/.test(s) ? 'Samsung Internet' : /Firefox\/|FxiOS/.test(s) ? 'Firefox'
    : /Chrome\/|CriOS/.test(s) ? 'Chrome' : /Safari\//.test(s) ? 'Safari' : 'Unknown';
  const os = /Windows/.test(s) ? 'Windows' : /iPhone|iPad|iPod/.test(s) ? 'iOS' : /Android/.test(s) ? 'Android' : /Mac OS X|Macintosh/.test(s) ? 'macOS'
    : /CrOS/.test(s) ? 'ChromeOS' : /Linux/.test(s) ? 'Linux' : 'Unknown';
  return { device_type, browser, os };
}

/** Cookie value is "<device id>.<secret>"; only a hash of the secret is stored. */
export function parseDeviceCookie(value: string | undefined | null) {
  const m = /^([a-f0-9]{32})\.([A-Za-z0-9_-]{40,60})$/.exec(String(value ?? ''));
  return m ? { id: m[1]!, secret: m[2]! } : null;
}
export function readCookie(header: string | null | undefined, name: string) {
  for (const part of String(header ?? '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) { try { return decodeURIComponent(part.slice(i + 1).trim()); } catch { return null; } }
  }
  return null;
}
export const deviceCookieHeader = (value: string) =>
  `${DEVICE_COOKIE}=${value}; Path=/; Max-Age=${DEVICE_COOKIE_MAX_AGE}; HttpOnly; Secure; SameSite=None; Partitioned`;

const enc = new TextEncoder();
const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - s.length % 4) % 4)), c => c.charCodeAt(0));
export const randomHex = (bytes: number) => [...crypto.getRandomValues(new Uint8Array(bytes))].map(b => b.toString(16).padStart(2, '0')).join('');
export const randomToken = (bytes = 32) => b64url(crypto.getRandomValues(new Uint8Array(bytes)));
export async function sha256Hex(value: string) {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(value)))].map(b => b.toString(16).padStart(2, '0')).join('');
}
export function sameText(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0; for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
async function hmac(secret: string, payload: string) {
  const key = await crypto.subtle.importKey('raw', enc.encode('cm-admin-device:' + secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64url(new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(payload))));
}
export type ApprovalClaims = { d: string; n: string; e: number };
export async function signApprovalToken(secret: string, deviceId: string, nonce: string, now = Date.now()) {
  if (!secret || secret.length < 16) throw new Error('Approval links are unavailable.');
  const payload = b64url(enc.encode(JSON.stringify({ d: deviceId, n: nonce, e: now + APPROVAL_LINK_TTL_MS } satisfies ApprovalClaims)));
  return `${payload}.${await hmac(secret, payload)}`;
}
/** Claims only for an untampered, unexpired link; the caller also checks the nonce still matches the device. */
export async function verifyApprovalToken(secret: string, token: string, now = Date.now()): Promise<ApprovalClaims | null> {
  if (!secret || typeof token !== 'string' || token.length > 600) return null;
  const [payload, sig, extra] = token.split('.');
  if (!payload || !sig || extra !== undefined) return null;
  if (!sameText(await hmac(secret, payload), sig)) return null;
  try {
    const c = JSON.parse(new TextDecoder().decode(fromB64url(payload))) as ApprovalClaims;
    if (typeof c.d !== 'string' || typeof c.n !== 'string' || typeof c.e !== 'number' || c.e < now) return null;
    return c;
  } catch { return null; }
}
