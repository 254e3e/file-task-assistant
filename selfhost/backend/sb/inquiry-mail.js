import { sendMail } from './mail.js';
export async function sendInquiryEmail(row, { send = sendMail, env = process.env, logger = console } = {}) {
  if (!/^(Quote Request|Service Request|Warranty Claim) — /.test(row.subject || '')) return false;
  try {
    const to = env.ORDER_ADMIN_EMAIL || env.SMTP_USER;
    if (!to || !/^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/.test(to)) throw new Error('Recipient unavailable');
    const sent = await send({ to, subject: `Captain Marine — ${row.subject}`, text: `${row.message}\nPhone: ${row.phone}\nReply to: ${row.email}\n\nView attachments in Admin > Contact Messages.\n${env.SITE_URL || ''}/admin/messages` });
    if (!sent) throw new Error('SMTP unavailable');
    logger.info(`[inquiry-mail] SMTP accepted id=${row.id}`);
    return true;
  } catch {
    logger.error(`[inquiry-mail] delivery failed id=${row.id}; request remains in admin messages`);
    return false;
  }
}