import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { registrationMessage, sendRegistrationEmail } from './registration-mail.js';
const user = { id: 'new-account', email: 'customer@example.test', raw_user_meta_data: { full_name: 'Customer <script>' } };
const base = { env: { SITE_URL: 'https://store.test' }, logger: { error() {} }, failedBeforeData: e => e.code === 'ECONNECTION' };
test('welcome email is informational, branded and has no activation or verification link', () => {
  const mail = registrationMessage(user, base.env);
  assert.equal(mail.to, user.email);
  assert.match(mail.text, /account has been successfully created/);
  assert.match(mail.html, /captain-marine-logo.jpg/);
  assert.doesNotMatch(mail.html, /<a\b|verify|activation|token=|<script>/i);
});
test('mail is accepted once and retries cannot send a second welcome', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'registration-mail-'));
  try {
    let sends = 0;
    const options = { ...base, receiptDir: dir, send: async () => { sends++; return true; } };
    assert.equal((await sendRegistrationEmail(user, options)).status, 'accepted');
    assert.equal((await sendRegistrationEmail(user, options)).status, 'duplicate_skipped');
    assert.equal(sends, 1);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
test('email failure is returned without throwing back into account creation', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'registration-mail-'));
  try {
    assert.equal((await sendRegistrationEmail(user, { ...base, receiptDir: dir, send: async () => { throw new Error('mail unavailable'); } })).status, 'failed');
  } finally { await rm(dir, { recursive: true, force: true }); }
});
test('safe pre-delivery failure is retried; uncertain delivery is not', async () => {
  for (const safe of [true, false]) {
    const dir = await mkdtemp(join(tmpdir(), 'registration-mail-'));
    try {
      let sends = 0;
      const result = await sendRegistrationEmail(user, { ...base, receiptDir: dir, schedule: fn => fn(), send: async () => { sends++; if (sends === 1) throw Object.assign(new Error('mail failed'), { code: safe ? 'ECONNECTION' : 'UNCERTAIN' }); return true; } });
      assert.equal(result.status, safe ? 'accepted' : 'failed');
      assert.equal(sends, safe ? 2 : 1);
    } finally { await rm(dir, { recursive: true, force: true }); }
  }
});
