import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sendInquiryEmail } from './inquiry-mail.js';
const row = { id: 'test', subject: 'Quote Request — Test', message: 'Requirements: Pump', phone: '+971 501234567', email: 'visitor@example.test' };
const logger = { info() {}, error() {} };
test('inquiry sends to the existing admin recipient, not the visitor', async () => {
  let message;
  assert.equal(await sendInquiryEmail(row, { env: { ORDER_ADMIN_EMAIL: 'info@captainmarineuae.com' }, logger, send: async m => { message = m; return true; } }), true);
  assert.equal(message.to, 'info@captainmarineuae.com');
});
test('SMTP failure does not fail the saved request and unrelated contact messages do not send', async () => {
  assert.equal(await sendInquiryEmail(row, { env: { SMTP_USER: 'info@captainmarineuae.com' }, logger, send: async () => { throw new Error('SMTP failure'); } }), false);
  assert.equal(await sendInquiryEmail({ ...row, subject: 'Other contact' }, { send: async () => { throw new Error('Should not send'); } }), false);
});