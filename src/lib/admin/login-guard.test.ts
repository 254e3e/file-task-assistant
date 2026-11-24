import { describe, expect, it } from 'vitest';
import { activeFailures, LOGIN_BLOCK_MS, attemptsLeft, isLoginBlocked, loginBlockKey, RECOVERY_TTL_MS, signRecoveryToken, verifyRecoveryToken } from './login-guard';

const secret = 'test-secret-that-is-long-enough';
describe('admin login blocking', () => {
  it('allows the first two wrong passwords', () => { expect(isLoginBlocked(2)).toBe(false); expect(attemptsLeft(2)).toBe(1); });
  it('blocks the device after the third wrong password', () => { expect(isLoginBlocked(3)).toBe(true); expect(attemptsLeft(3)).toBe(0); });
  it('keeps the device blocked for 24 hours', () => expect(isLoginBlocked(activeFailures(3, 0, LOGIN_BLOCK_MS - 1))).toBe(true));
  it('lifts the block after 24 hours', () => expect(isLoginBlocked(activeFailures(3, 0, LOGIN_BLOCK_MS))).toBe(false));
  it('blocks per device address', () => expect(loginBlockKey('203.0.113.9')).not.toBe(loginBlockKey('203.0.113.10')));
});
describe('admin recovery links', () => {
  it('accepts an untouched link for the same account and purpose', async () => {
    const t = await signRecoveryToken(secret, 'user-1', 'password', 1000);
    expect(await verifyRecoveryToken(secret, t, 2000)).toMatchObject({ u: 'user-1', k: 'password' });
  });
  it('expires after 30 minutes', async () => {
    const t = await signRecoveryToken(secret, 'user-1', 'username', 1000);
    expect(await verifyRecoveryToken(secret, t, 1000 + RECOVERY_TTL_MS + 1)).toBeNull();
  });
  it('rejects an edited link', async () => {
    const t = await signRecoveryToken(secret, 'user-1', 'username', 1000);
    const [p, s] = t.split('.');
    const forged = btoa(JSON.stringify({ u: 'user-2', k: 'password', e: 9e15, n: 'x' })).replace(/=+$/, '');
    expect(await verifyRecoveryToken(secret, `${forged}.${s}`, 2000)).toBeNull();
    expect(await verifyRecoveryToken('another-secret-long-enough', `${p}.${s}`, 2000)).toBeNull();
  });
});
