import test from 'node:test';
import assert from 'node:assert/strict';
import { sendAdminRecoveryEmail } from './admin-recovery-mail.js';
const logger = { info() {}, error() {} };
const body = { to: 'info@captainmarineuae.com', subject: 'Admin password reset', html: '<p>x</p>', text: 'x' };
test('sends the recovery email to the official mailbox', async () => {
  let sent; assert.deepEqual(await sendAdminRecoveryEmail(body, { configured: () => true, send: async m => { sent = m; return true; }, logger }), { status: 'accepted' });
  assert.equal(sent.to, 'info@captainmarineuae.com');
});
test('reports missing SMTP setup', async () => assert.deepEqual(await sendAdminRecoveryEmail(body, { configured: () => false, logger }), { status: 'not_configured' }));
test('reports SMTP failures', async () => assert.deepEqual(await sendAdminRecoveryEmail(body, { configured: () => true, send: async () => { throw new Error('x'); }, logger }), { status: 'failed' }));
