// SMTP email. Admin > Notification Settings (catalog_items private_settings/notifications) wins; SMTP_* in .env is the fallback.
import nodemailer from 'nodemailer';
import { selectOne } from './db.js';
import { brandEmailHtml } from './email-layout.js';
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
// Settings are re-read at most every 30 s (saving in Admin clears the cache), so each email skips a database round trip.
let loadedAt = 0;
const SETTINGS_TTL = 30000;
export function forgetNotificationSettings() { loadedAt = 0; }
async function currentSettings() {
  if (!dbCfg || Date.now() - loadedAt > SETTINGS_TTL) { await loadNotificationSettings(); loadedAt = Date.now(); }
  return dbCfg;
}
/** Failures before the message body is handed over (connect, greeting, login, sender/recipient). Nothing was delivered, so a resend cannot duplicate. */
export function failedBeforeData(e) {
  const command = String(e?.command || '').toUpperCase();
  if (command === 'DATA' || command === 'MESSAGE') return false;
  return ['CONN', 'EHLO', 'HELO', 'STARTTLS', 'AUTH', 'AUTH PLAIN', 'AUTH LOGIN', 'MAIL FROM', 'RCPT TO', 'API'].includes(command)
    || ['ECONNECTION', 'EDNS', 'EAUTH', 'ETLS', 'ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN'].includes(String(e?.code || ''));
}
function transportFor(cfg) {
  const key = JSON.stringify(cfg);
  if (!transport || key !== transportKey) {
    try { transport?.close(); } catch { /* ignore */ }
    // A pooled connection stays logged in, so the next email skips the connect + TLS + login steps.
    transport = nodemailer.createTransport({ pool: true, maxConnections: 3, maxMessages: 200, host: cfg.host, port: cfg.port, secure: cfg.secure, requireTLS: cfg.requireTLS, auth: { user: cfg.user, pass: cfg.pass }, connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 20000 });
    transportKey = key;
  }
  return transport;
}
/** Opens the SMTP connection at server start so the first order email does not wait for it. */
export async function warmMail() {
  try { const cfg = smtpConfig(await currentSettings()); if (cfg) await transportFor(cfg).verify(); } catch (e) { console.warn('[mail] SMTP warm-up failed', String(e?.code || 'SMTP_ERROR')); }
}
export async function sendMail({ to, subject, text, html }, { transportFactory = transportFor } = {}) {
  const cfg = smtpConfig(await currentSettings());
  if (!cfg) { console.warn('[mail] SMTP not configured; email not sent'); return false; }
  const message = { from: cfg.from, to, subject, text, html: brandEmailHtml(html, process.env.SITE_URL) };
  let result;
  try { result = await transportFactory(cfg).sendMail(message); }
  catch (e) {
    // A pooled connection the mail server closed while idle fails before DATA: reconnect once at once.
    if (!failedBeforeData(e)) throw e;
    try { transport?.close(); } catch { /* ignore */ }
    transport = null;
    result = await transportFactory(cfg).sendMail(message);
  }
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
