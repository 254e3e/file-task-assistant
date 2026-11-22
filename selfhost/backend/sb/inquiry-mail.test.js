import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sendInquiryEmail } from './inquiry-mail.js';
const row = { id: 'test', name: 'Test Visitor', subject: 'Quote Request — Test', message: 'Requirements: Pump', phone: '+971 501234567', email: 'visitor@example.test', created_at: '2026-11-22T10:00:00Z' };
const logger = { info() {}, error() {} };
test('inquiry goes to the official email from admin settings, not the visitor', async () => {
  let message;
  assert.equal(await sendInquiryEmail(row, { officialEmail: 'info@captainmarineuae.com', env: { ORDER_ADMIN_EMAIL: 'other@example.test' }, logger, send: async m => { message = m; return true; } }), true);
  assert.equal(message.to, 'info@captainmarineuae.com');
  assert.match(message.text, /Type: Quotation/);
  assert.match(message.text, /Phone: \+971 501234567/);
  assert.match(message.text, /Submitted: 22 Nov 2026, 14:00/);
});
test('general contact form submissions are emailed too', async () => {
  let message;
  assert.equal(await sendInquiryEmail({ ...row, subject: 'Opening hours' }, { officialEmail: 'info@captainmarineuae.com', env: {}, logger, send: async m => { message = m; return true; } }), true);
  assert.match(message.text, /Type: Contact/);
});
test('SMTP failure does not fail the saved inquiry', async () => {
  assert.equal(await sendInquiryEmail(row, { env: { SMTP_USER: 'info@captainmarineuae.com' }, logger, send: async () => { throw new Error('SMTP failure'); } }), false);
});
