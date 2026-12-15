import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerAccount, canClaimHistoricalOrders } from './registration.js';
import { afterCommit, takeCommitEffects } from './transaction-effects.js';

const body = { email: ' Customer@example.test ', password: 'Marine-Safe-123', data: { full_name: 'Customer', phone: '+971501234567' } };
test('new registration activates immediately without creating a session and queues informational mail', async () => {
  let saved, queued;
  const user = await registerAccount(body, { findUser: async () => null, createUser: async input => { saved = input; return { id: 'new', email: input.email }; }, queueEmail: u => { queued = u; } });
  assert.equal(saved.confirmed, true);
  assert.equal(saved.email, 'customer@example.test');
  assert.deepEqual(saved.appMeta, { registration_without_verification: true });
  assert.equal(user.access_token, undefined);
  assert.equal(user.refresh_token, undefined);
  assert.equal(queued.id, user.id);
});
test('existing email is rejected without changing its account or emailing it', async () => {
  await assert.rejects(registerAccount(body, { findUser: async () => ({ id: 'old' }), createUser: async () => assert.fail('must not recreate'), queueEmail: () => assert.fail('must not email') }), { code: 'user_already_exists' });
});
test('invalid required fields never create an account', async () => {
  for (const input of [{ ...body, password: 'short' }, { ...body, email: 'invalid' }, { ...body, data: { ...body.data, full_name: '' } }, { ...body, data: { ...body.data, phone: '' } }]) {
    await assert.rejects(registerAccount(input, { findUser: async () => null, createUser: async () => assert.fail('must not create'), queueEmail: () => assert.fail('must not email') }));
  }
});
test('new unverified mailbox cannot claim historical guest orders', () => {
  assert.equal(canClaimHistoricalOrders({ raw_app_meta_data: { registration_without_verification: true } }), false);
  assert.equal(canClaimHistoricalOrders({ raw_app_meta_data: '{"registration_without_verification":true}' }), false);
});
test('existing accounts keep their historical order behavior', () => {
  assert.equal(canClaimHistoricalOrders({ raw_app_meta_data: { provider: 'email' } }), true);
});
test('mail cannot start until the account transaction has committed', async () => {
  const conn = {};
  let sends = 0;
  const user = await registerAccount(body, { findUser: async () => null, createUser: async () => ({ id: 'saved' }), queueEmail: () => afterCommit(conn, async () => { sends++; }) });
  assert.equal(user.id, 'saved');
  assert.equal(sends, 0);
  const effects = takeCommitEffects(conn);
  assert.equal(effects.length, 1);
  await effects[0]();
  assert.equal(sends, 1);
});
test('concurrent duplicate email remains a duplicate validation error', async () => {
  await assert.rejects(registerAccount(body, { findUser: async () => null, createUser: async () => { throw Object.assign(new Error('duplicate'), { code: 'ER_DUP_ENTRY' }); }, queueEmail: () => assert.fail('must not email') }), { code: 'user_already_exists' });
});