import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sendInvoiceEmail } from './invoice-mail.js';

const body = { order_id: 'abc-123', key: 'confirmed', to: 'buyer@example.com', subject: 'Invoice', html: '<p>x</p>', text: 'x' };
const quiet = { info() {}, error() {} };

test('confirmed invoice is emailed once per order', async () => {
  const receiptDir = await mkdtemp(join(tmpdir(), 'inv-'));
  let sent = 0; const send = async () => { sent++; return true; };
  assert.equal((await sendInvoiceEmail(body, { send, configured: () => true, receiptDir, logger: quiet })).status, 'accepted');
  assert.equal((await sendInvoiceEmail(body, { send, configured: () => true, receiptDir, logger: quiet })).status, 'duplicate_skipped');
  assert.equal(sent, 1);
});

test('manual resend always sends', async () => {
  const receiptDir = await mkdtemp(join(tmpdir(), 'inv-'));
  let sent = 0; const send = async () => { sent++; return true; };
  await sendInvoiceEmail({ ...body, key: 'manual-1' }, { send, configured: () => true, receiptDir, logger: quiet });
  await sendInvoiceEmail({ ...body, key: 'manual-2' }, { send, configured: () => true, receiptDir, logger: quiet });
  assert.equal(sent, 2);
});

test('reports not configured without SMTP', async () => {
  assert.equal((await sendInvoiceEmail(body, { configured: () => false })).status, 'not_configured');
});
