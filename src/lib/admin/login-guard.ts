// Pure admin sign-in safety rules shared by the login, recovery and unblock server functions.
export const MAX_FAILED_LOGINS = 3;
export const RECOVERY_TTL_MS = 30 * 60 * 1000;
export const LOGIN_BLOCK_PREFIX = 'admin-login-block:';
export const RECOVERY_USED_PREFIX = 'admin-recovery-used:';
export type RecoveryKind = 'password' | 'username';
export type RecoveryClaims = { u: string; k: RecoveryKind; e: number; n: string };

export const loginBlockKey = (ip: string) => LOGIN_BLOCK_PREFIX + (ip.trim().slice(0, 100) || 'unknown');
/** The device is blocked once it has reached the maximum number of failed sign-ins. */
export const isLoginBlocked = (failures: number) => failures >= MAX_FAILED_LOGINS;
export const attemptsLeft = (failures: number) => Math.max(0, MAX_FAILED_LOGINS - failures);

const enc = new TextEncoder();
const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - s.length % 4) % 4)), c => c.charCodeAt(0));
async function hmac(secret: string, payload: string) {
  const key = await crypto.subtle.importKey('raw', enc.encode('cm-admin-recovery:' + secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64url(new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(payload))));
}

export async function signRecoveryToken(secret: string, userId: string, kind: RecoveryKind, now = Date.now()) {
  if (!secret || secret.length < 16) throw new Error('Recovery is unavailable.');
  const nonce = b64url(crypto.getRandomValues(new Uint8Array(18)));
  const payload = b64url(enc.encode(JSON.stringify({ u: userId, k: kind, e: now + RECOVERY_TTL_MS, n: nonce } satisfies RecoveryClaims)));
  return `${payload}.${await hmac(secret, payload)}`;
}

/** Returns the claims only for an untampered, unexpired token. Single use is enforced by the caller. */
export async function verifyRecoveryToken(secret: string, token: string, now = Date.now()): Promise<RecoveryClaims | null> {
  if (!secret || typeof token !== 'string' || token.length > 600) return null;
  const [payload, sig, extra] = token.split('.');
  if (!payload || !sig || extra !== undefined) return null;
  const expected = await hmac(secret, payload);
  if (expected.length !== sig.length) return null;
  let diff = 0; for (let i = 0; i < sig.length; i++) diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
  if (diff) return null;
  try {
    const c = JSON.parse(new TextDecoder().decode(fromB64url(payload))) as RecoveryClaims;
    if (typeof c.u !== 'string' || (c.k !== 'password' && c.k !== 'username') || typeof c.n !== 'string' || typeof c.e !== 'number' || c.e < now) return null;
    return c;
  } catch { return null; }
}
