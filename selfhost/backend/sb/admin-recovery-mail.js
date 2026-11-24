// cPanel-only: delivers admin password/username recovery emails the website prepared.
// The website always addresses them to the official company email from Contact & Communication.
import { sendMail, mailConfigured } from './mail.js';

const EMAIL = /^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/;

export async function sendAdminRecoveryEmail(body, { send = sendMail, configured = mailConfigured, logger = console } = {}) {
  const { to, subject, html, text } = body || {};
  if (!EMAIL.test(String(to || '')) || typeof subject !== 'string' || typeof html !== 'string' || html.length > 200000) return { status: 'failed' };
  if (!configured()) return { status: 'not_configured' };
  try {
    const ok = await send({ to, subject: subject.slice(0, 200), html, text: String(text || '').slice(0, 20000) });
    if (!ok) throw new Error('SMTP not accepted');
    logger.info('[admin-recovery-mail] accepted');
    return { status: 'accepted' };
  } catch (e) {
    logger.error(`[admin-recovery-mail] failed code=${String(e.code || 'MAIL_FAILED').replace(/[^A-Z0-9_]/gi, '')}`);
    return { status: 'failed' };
  }
}
