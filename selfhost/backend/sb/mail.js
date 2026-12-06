// SMTP email. Admin > Notification Settings (catalog_items private_settings/notifications) wins; SMTP_* in .env is the fallback.
import nodemailer from 'nodemailer';
import { selectOne } from './db.js';
let transport, transportKey = '', dbCfg = null;

const parse = (d) => { if (typeof d === 'string') { try { return JSON.parse(d); } catch { return null; } } return d; };
export async function loadNotificationSettings(conn = null) {
  try { const row = await selectOne(conn, 'catalog_items', { kind: 'private_settings', id: 'notifications' }); dbCfg = parse(row?.data) || {}; }
  catch { dbCfg = dbCfg || {}; }
  return dbCfg;
}
export function notificationPrefs(s = dbCfg || {}) {
  const e = s.email || {};
  return { enabled: e.enabled !== false, order_alerts: e.order_alerts !== false, contact_alerts: e.contact_alerts !== false, business_email: typeof e.business_email === 'string' ? e.business_email.trim() : '' };
}
export function smtpConfig(s = dbCfg || {}, env = process.env) {
  const e = s.email || {};
  if (e.smtp_host && e.smtp_user && e.smtp_password) {
    const port = Number(e.smtp_port) || 465;
    return { host: e.smtp_host, port, secure: e.encryption ? e.encryption === 'ssl' : port === 465, requireTLS: e.encryption === 'tls', user: e.smtp_user, pass: e.smtp_password, from: e.from_email || e.smtp_user };
  }
  if (env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASSWORD) {
    const port = Number(env.SMTP_PORT || 465);
    return { host: env.SMTP_HOST, port, secure: env.SMTP_SECURE ? env.SMTP_SECURE === 'true' : port === 465, requireTLS: false, user: env.SMTP_USER, pass: env.SMTP_PASSWORD, from: env.SMTP_FROM || env.SMTP_USER };
  }
  return null;
}
export const mailConfigured = () => Boolean(smtpConfig());
export async function sendMail({ to, subject, text, html }) {
  await loadNotificationSettings();
  const cfg = smtpConfig();
  if (!cfg) { console.warn('[mail] SMTP not configured; email to', to, 'not sent'); return false; }
  const key = JSON.stringify(cfg);
  if (!transport || key !== transportKey) {
    transport = nodemailer.createTransport({ host: cfg.host, port: cfg.port, secure: cfg.secure, requireTLS: cfg.requireTLS, auth: { user: cfg.user, pass: cfg.pass }, connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000 });
    transportKey = key;
  }
  const result = await transport.sendMail({ from: cfg.from, to, subject, text, html });
  if (!result.accepted?.length || result.rejected?.length) throw Object.assign(new Error('SMTP rejected recipient'), { code: 'RECIPIENT_REJECTED' });
  return true;
}
/** Admin "Send test email": checks the login, then mails the business address. */
export async function sendTestNotificationEmail() {
  const s = await loadNotificationSettings();
  const cfg = smtpConfig(s);
  if (!cfg) return { ok: false, message: 'Enter SMTP host, username and password, then save.' };
  const contact = parse((await selectOne(null, 'catalog_items', { kind: 'site_settings', id: 'contact' }).catch(() => null))?.data);
  const to = notificationPrefs(s).business_email || contact?.value?.email || cfg.user;
  try {
    const t = nodemailer.createTransport({ host: cfg.host, port: cfg.port, secure: cfg.secure, requireTLS: cfg.requireTLS, auth: { user: cfg.user, pass: cfg.pass }, connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000 });
    await t.verify();
    await t.sendMail({ from: cfg.from, to, subject: 'Captain Marine — test notification', text: 'Email notifications are working.' });
    return { ok: true, message: `Test email sent to ${to}.` };
  } catch (e) {
    const code = String(e.code || '');
    return { ok: false, message: code === 'EAUTH' ? 'The mail server refused the username or password.' : ['ECONNECTION', 'ETIMEDOUT', 'ESOCKET', 'EDNS'].includes(code) ? 'Could not connect to the mail server. Check host, port and encryption.' : 'The mail server did not accept the test email.' };
  }
}
