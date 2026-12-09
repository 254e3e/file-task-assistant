import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sendPriceRequestEmails } from './price-request-mail.js';
const row = { id: '00000000-0000-4000-8000-000000000001', name: 'Test Visitor', email: 'visitor@example.test', phone: '', subject: 'Price Request — Anchor', message: 'Product: Anchor\nQuantity: 2' };
const logger = { info() {}, error() {} };
test('price request sends owner and customer independently exactly once across concurrent retries', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'price-mail-')); const sent = [];
  try {
    const opts = { receiptDir: dir, officialEmail: 'info@captainmarineuae.com', env: { SITE_URL: 'https://captainmarineuae.com' }, logger, send: async m => { sent.push(m); return true; } };
    await Promise.all([sendPriceRequestEmails(row, opts), sendPriceRequestEmails(row, opts)]);
    assert.equal(sent.length, 2); assert.deepEqual(sent.map(m => m.to).sort(), ['info@captainmarineuae.com', 'visitor@example.test']);
    assert.match(sent.find(m => m.to === row.email).text, /request has been received/);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
test('owner delivery failure does not prevent customer confirmation or cause uncertain resend', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'price-mail-')); let count = 0;
  try {
    const opts = { receiptDir: dir, officialEmail: 'info@captainmarineuae.com', env: {}, logger, send: async m => { count++; if(m.to !== row.email) throw new Error('uncertain'); return true; } };
    const result = await sendPriceRequestEmails(row, opts); assert.equal(result.find(r => r.kind === 'customer').status, 'accepted');
    await sendPriceRequestEmails(row, opts); assert.equal(count, 2);
  } finally { await rm(dir, { recursive: true, force: true }); }
});