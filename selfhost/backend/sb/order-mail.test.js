import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sendOrderEmails, orderMessage } from './order-mail.js';
import { afterCommit, takeCommitEffects } from './transaction-effects.js';

const order = { id: '11111111-1111-4111-8111-111111111111', order_number: 'CM-EMAIL-TEST', billing: { first_name: 'Test', last_name: 'Customer', email: 'customer@example.test' }, items: [{ name: 'Marine pump', qty: 2, price: 100 }], subtotal: 200, shipping_fee: 35, vat_amount: 11.75, total: 246.75, status: 'pending' };
const env = { SMTP_USER: 'admin@example.test', SITE_URL: 'https://captainmarineuae.com' };
const logger = { info() {}, error() {} };
async function fixture(fn) {
  const receiptDir = await mkdtemp(join(tmpdir(), 'order-mail-test-'));
  try { await fn(receiptDir); } finally { await rm(receiptDir, { recursive: true, force: true }); }
}

test('confirmation uses checkout email, not the admin address', () => {
  assert.equal(orderMessage(order, 'customer', env).to, 'customer@example.test');
  assert.equal(orderMessage(order, 'admin', env).to, 'admin@example.test');
});
test('admin recipient can use the existing configured notification address', () => {
  assert.equal(orderMessage(order, 'admin', { ...env, ORDER_ADMIN_EMAIL: 'owner@example.test' }).to, 'owner@example.test');
});
test('owner copy goes to the official company email from Contact & Communication', () => {
  assert.equal(orderMessage(order, 'admin', { ...env, ORDER_ADMIN_EMAIL: 'owner@example.test' }, 'info@captainmarineuae.com').to, 'info@captainmarineuae.com');
  assert.equal(orderMessage(order, 'customer', env, 'info@captainmarineuae.com').to, 'customer@example.test');
  assert.match(orderMessage(order, 'customer', env, 'info@captainmarineuae.com').text, /Contact: info@captainmarineuae\.com/);
});
test('confirmation retains saved order values and checkout customer details', () => {
  const message = orderMessage(order, 'customer', env);
  assert.match(message.text, /CM-EMAIL-TEST/);
  assert.match(message.text, /Customer: Test Customer/);
  assert.match(message.text, /Marine pump \| Quantity: 2 \| AED 100\.00 \| AED 200\.00/);
  assert.match(message.text, /Total: AED 246\.75/);
  assert.match(message.text, /Status: pending/);
  assert.match(message.text, /Contact: admin@example.test/);
});
test('customer delivery continues when admin SMTP fails', () => fixture(async (receiptDir) => {
  const delivered = [];
  const results = await sendOrderEmails(order, { receiptDir, env, logger, send: async (m) => { if (m.to === env.SMTP_USER) throw new Error('admin rejected'); delivered.push(m.to); return true; } });
  assert.deepEqual(delivered, ['customer@example.test']);
  assert.equal(results.find((r) => r.kind === 'customer').status, 'accepted');
}));
test('admin delivery continues and customer errors are logged without exposing credentials', () => fixture(async (receiptDir) => {
  const delivered = [], errors = [];
  await sendOrderEmails(order, { receiptDir, env, logger: { info() {}, error: (e) => errors.push(e) }, send: async (m) => { if (m.to === order.billing.email) throw Object.assign(new Error('secret-password'), { code: 'EENVELOPE', responseCode: 550 }); delivered.push(m.to); return true; } });
  assert.deepEqual(delivered, ['admin@example.test']);
  assert.match(errors[0], /customer failed order=CM-EMAIL-TEST code=EENVELOPE smtp=550/);
  assert.equal(errors[0].includes('secret-password'), false);
}));
test('atomic receipts prevent duplicates from concurrent calls and later retries', () => fixture(async (receiptDir) => {
  const delivered = [];
  const options = { receiptDir, env, logger, send: async (m) => { delivered.push(m.to); return true; } };
  await Promise.all([sendOrderEmails(order, options), sendOrderEmails(order, options)]);
  await sendOrderEmails(order, options);
  assert.deepEqual(delivered.sort(), ['admin@example.test', 'customer@example.test']);
  assert.equal(JSON.parse(await readFile(join(receiptDir, `${order.id}-customer.json`))).status, 'accepted');
}));
test('uncertain SMTP failures are not automatically resent', () => fixture(async (receiptDir) => {
  let calls = 0;
  const options = { receiptDir, env, logger, send: async () => { calls++; throw new Error('connection lost after DATA'); } };
  await sendOrderEmails(order, options);
  await sendOrderEmails(order, options);
  assert.equal(calls, 2);
}));
test('effects are deferred until commit and discarded on rollback', async () => {
  const conn = {}, rolledBack = {};
  let calls = 0;
  afterCommit(conn, async () => { calls++; });
  assert.equal(calls, 0);
  for (const effect of takeCommitEffects(conn)) await effect();
  assert.equal(calls, 1);
  assert.equal(takeCommitEffects(conn).length, 0);
  afterCommit(rolledBack, async () => { calls++; });
  takeCommitEffects(rolledBack);
  assert.equal(takeCommitEffects(rolledBack).length, 0);
  assert.equal(calls, 1);
});test('a connection failure before the message is sent is retried and then delivered once', () => fixture(async (receiptDir) => {
  let calls = 0;
  const send = async () => { calls++; if (calls === 1) throw Object.assign(new Error('connect'), { code: 'ECONNECTION', command: 'CONN' }); return true; };
  const results = await sendOrderEmails(order, { receiptDir, env, logger, kinds: ['customer'], send, retryDelays: [1], schedule: (fn) => fn() });
  assert.deepEqual(results, [{ kind: 'customer', status: 'accepted' }]);
  assert.equal(calls, 2);
}));
test('a failure after the message body was handed over is never resent', () => fixture(async (receiptDir) => {
  let calls = 0;
  const send = async () => { calls++; throw Object.assign(new Error('timeout'), { code: 'ETIMEDOUT', command: 'DATA' }); };
  const results = await sendOrderEmails(order, { receiptDir, env, logger, kinds: ['customer'], send, retryDelays: [1, 1], schedule: (fn) => fn() });
  assert.deepEqual(results, [{ kind: 'customer', status: 'failed_or_uncertain' }]);
  assert.equal(calls, 1);
}));
