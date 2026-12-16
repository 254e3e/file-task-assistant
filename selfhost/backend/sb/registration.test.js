import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerAccount, canClaimHistoricalOrders, requiresEmailVerification, isAlreadyVerified, otpWindow, otpExpired } from './registration.js';
import { readFileSync } from 'node:fs';

const body = { email: ' Customer@example.test ', password: 'Marine-Safe-123', data: { full_name: 'Customer', phone: '+971501234567' } };
const deps = (overrides = {}) => ({
  findUser: async () => null,
  createUser: async input => ({ id: 'new', email: input.email, encrypted_password: 'hash' }),
  issueOtp: async () => {},
  queueEmail: () => {},
  ...overrides,
});

test('new customer creates a pending account and requests an OTP without returning the OTP', async () => {
  let saved, issued;
  const result = await registerAccount(body, deps({
    createUser: async input => { saved = input; return { id: 'new', email: input.email, encrypted_password: 'hash' }; },
    issueOtp: async (user, code) => { issued = { user, code }; },
  }));
  assert.equal(saved.confirmed, false);
  assert.equal(saved.email, 'customer@example.test');
  assert.deepEqual(saved.appMeta, { email_otp_pending: true });
  assert.match(issued.code, /^\d{6}$/);
  assert.equal(result.user.id, 'new');
  assert.equal('otp' in result, false);
});

test('verified addresses remain unique and unchanged', async () => {
  await assert.rejects(registerAccount(body, deps({ findUser: async () => ({ id: 'old', email_confirmed_at: '2026-01-01' }) })), { code: 'user_already_exists' });
});

test('pending customer can request a new OTP without recreating or changing their account', async () => {
  const old = { id: 'old', email: 'customer@example.test', encrypted_password: 'old-hash', email_confirmed_at: null };
  let issued = 0;
  const result = await registerAccount(body, deps({ findUser: async () => old, createUser: async () => assert.fail('must not recreate'), issueOtp: async () => { issued++; } }));
  assert.equal(result.user, old);
  assert.equal(issued, 1);
});

test('legacy instantly-active registrations are treated as unverified and can recover through OTP', async () => {
  const old = { id: 'legacy', email: 'customer@example.test', encrypted_password: 'old-hash', email_confirmed_at: '2026-01-01', raw_app_meta_data: { registration_without_verification: true } };
  let issued = 0;
  const result = await registerAccount(body, deps({ findUser: async () => old, createUser: async () => assert.fail('must not recreate'), issueOtp: async () => { issued++; } }));
  assert.equal(result.user.id, 'legacy');
  assert.equal(issued, 1);
  assert.equal(requiresEmailVerification(old), true);
  assert.equal(canClaimHistoricalOrders(old), false);
});

test('invalid input never creates an account or issues a code', async () => {
  for (const input of [{ ...body, password: 'short' }, { ...body, email: 'invalid' }, { ...body, data: { ...body.data, full_name: '' } }, { ...body, data: { ...body.data, phone: '' } }]) {
    await assert.rejects(registerAccount(input, deps({ createUser: async () => assert.fail('must not create'), issueOtp: async () => assert.fail('must not issue') })));
  }
});

test('concurrent duplicate email remains a duplicate validation error', async () => {
  await assert.rejects(registerAccount(body, deps({ createUser: async () => { throw Object.assign(new Error('duplicate'), { code: 'ER_DUP_ENTRY' }); } })), { code: 'user_already_exists' });
});

test('OTP-verified customer can claim guest orders while legacy no-verification accounts cannot', () => {
  assert.equal(canClaimHistoricalOrders({ raw_app_meta_data: { email_otp_pending: true } }), true);
  assert.equal(canClaimHistoricalOrders({ raw_app_meta_data: { registration_without_verification: true } }), false);
  assert.equal(canClaimHistoricalOrders({ raw_app_meta_data: { provider: 'email' } }), true);
  assert.equal(requiresEmailVerification({ email_confirmed_at: null, raw_app_meta_data: {} }), true);
  assert.equal(requiresEmailVerification({ email_confirmed_at: '2026-01-01', raw_app_meta_data: {} }), false);
  assert.equal(isAlreadyVerified({ email_confirmed_at: '2026-01-01', raw_app_meta_data: {} }), true);
  assert.equal(isAlreadyVerified({ email_confirmed_at: '2026-01-01', raw_app_meta_data: { registration_without_verification: true } }), false);
  assert.equal(isAlreadyVerified({ email_confirmed_at: null, raw_app_meta_data: {} }), false);
});
test('a new code stays valid for five minutes after it is sent, then expires', () => {
  const now = new Date('2026-12-16T17:00:00.000Z');
  const { sentAt, expiresAt } = otpWindow(now);
  const stored = expiresAt;
  assert.equal(stored, '2026-12-16 17:05:00.000');
  assert.equal(sentAt, '2026-12-16 17:00:00.000');
  assert.equal(otpExpired(stored, now.getTime() + 7000), false);
  assert.equal(otpExpired(stored, now.getTime() + 299000), false);
  assert.equal(otpExpired(stored, now.getTime() + 300000), true);
  assert.equal(otpExpired('not a date', now.getTime()), true);
});

test('the saved expiry is never written with the argument-less nowDb()', () => {
  const source = readFileSync(new URL('./auth.js', import.meta.url), 'utf8');
  assert.equal(/nowDb\([^)\s]/.test(source), false);
  assert.match(source, /otpWindow\(new Date\(\)\)/);
});
