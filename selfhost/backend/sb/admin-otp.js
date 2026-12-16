// Independent admin recovery rules; no dependency on customer registration.
import { createHmac, randomInt, randomBytes, timingSafeEqual } from 'node:crypto';
export const digest = (secret, value) => createHmac('sha256', secret).update(value).digest('hex');
const equal = (a, b) => { const x = Buffer.from(a || '', 'hex'), y = Buffer.from(b || '', 'hex'); return x.length === y.length && x.length > 0 && timingSafeEqual(x, y); };
export function validateRecoveryValue(kind, value, confirm) {
  if (value !== confirm) throw new Error('The confirmation does not match.');
  if (kind === 'username') {
    if (typeof value !== 'string' || !/^[a-zA-Z0-9_.-]{3,40}$/.test(value)) throw new Error('Use 3–40 letters, numbers, dots, underscores or hyphens.');
    return value.toLowerCase();
  }
  if (typeof value !== 'string' || value.length < 8 || value.length > 72 || !/[a-z]/.test(value) || !/[A-Z]/.test(value) || !/[0-9]/.test(value)) throw new Error('Use 8–72 characters, including uppercase, lowercase and a number.');
  return value;
}
export function createAdminRecovery({ secret, transaction, send, now = Date.now, randomCode = () => String(randomInt(0, 1000000)).padStart(6, '0') }) {
  if (!secret || secret.length < 32) throw new Error('Recovery configuration unavailable.');
  return async ({ action, kind, session, code, value, confirm }) => {
    if (!['username', 'password'].includes(kind) || !/^[a-f0-9]{64}$/.test(session || '')) throw new Error('Invalid recovery request.');
    if (!['request', 'verify', 'complete'].includes(action)) throw new Error('Invalid recovery action.');
    const outcome = await transaction(async store => {
      const account = await store.primary();
      if (!account) throw new Error('Recovery is unavailable. Contact the store owner.');
      const key = `admin-otp:${account.id}:${kind}`;
      const row = await store.read(key);
      const time = now();
      const binding = digest(secret, session);
      if (action === 'request') {
        if (row && time - row.sentAt < 60000) return { error: 'Please wait 60 seconds before requesting another code.' };
        const otp = randomCode();
        await store.save(key, { session: binding, hash: digest(secret, `${account.id}:${kind}:${session}:${otp}`), sentAt: time, expires: time + 300000, attempts: 0, verified: false });
        await store.audit(account.id, `${kind} recovery initiated`);
        store.afterCommit(() => send(account.email, otp, kind));
        return { ok: true, stage: 'otp', resendAfter: 60 };
      }
      if (!row || !equal(row.session, binding) || row.expires <= time) return { error: 'This recovery session has expired. Request a new code.' };
      if (action === 'verify') {
        if (row.verified || !row.hash) return { error: 'This code has already been used.' };
        if (row.attempts >= 5) return { error: 'Too many incorrect codes. Request a new code.' };
        if (!/^[0-9]{6}$/.test(code || '') || !equal(row.hash, digest(secret, `${account.id}:${kind}:${session}:${code}`))) {
          await store.save(key, { ...row, attempts: row.attempts + 1 });
          await store.audit(account.id, `${kind} OTP verification failed`);
          return { error: 'That code is incorrect. Check it and try again.' };
        }
        await store.save(key, { ...row, hash: '', verified: true, expires: time + 300000 });
        await store.audit(account.id, `${kind} OTP verification succeeded`);
        return { ok: true, stage: 'verified' };
      }
      if (!row.verified || row.hash) return { error: 'Verify the email code before changing credentials.' };
      const validated = validateRecoveryValue(kind, value, confirm);
      await store.update(account.id, kind, validated);
      await store.remove(key);
      // Invalidate the other operation's in-flight grant too.
      await store.remove(`admin-otp:${account.id}:${kind === 'password' ? 'username' : 'password'}`);
      await store.audit(account.id, `${kind} successfully changed${kind === 'password' ? '; administrator sessions revoked' : ''}`);
      return { ok: true, stage: 'complete' };
    });
    if (outcome.error) throw new Error(outcome.error);
    return outcome;
  };
}
export const newRecoverySession = () => randomBytes(32).toString('hex');
