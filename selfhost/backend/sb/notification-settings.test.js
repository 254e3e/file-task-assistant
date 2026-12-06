import { test } from 'node:test';
import assert from 'node:assert/strict';
import { smtpConfig, notificationPrefs } from './mail.js';

test('admin SMTP settings win over .env', () => {
  const c = smtpConfig({ email: { smtp_host: 'mail.a', smtp_user: 'u@a', smtp_password: 'p', smtp_port: 587, encryption: 'tls' } }, { SMTP_HOST: 'old', SMTP_USER: 'o', SMTP_PASSWORD: 'x' });
  assert.equal(c.host, 'mail.a'); assert.equal(c.secure, false); assert.equal(c.requireTLS, true);
});
test('blank admin SMTP keeps the existing .env mail server', () => {
  assert.equal(smtpConfig({}, { SMTP_HOST: 'old', SMTP_USER: 'o', SMTP_PASSWORD: 'x' }).host, 'old');
});
test('alert switches default on and can be turned off', () => {
  assert.deepEqual(notificationPrefs({}), { enabled: true, order_alerts: true, contact_alerts: true, business_email: '' });
  assert.equal(notificationPrefs({ email: { contact_alerts: false } }).contact_alerts, false);
});
