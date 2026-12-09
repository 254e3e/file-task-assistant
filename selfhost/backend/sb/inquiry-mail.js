import { sendMail } from './mail.js';
import { emailLayout, mailDetails, mailSection, mailText } from './email-layout.js';
const EMAIL = /^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/;
function inquiryType(subject) {
  const s = String(subject || '').toLowerCase();
  if (s.startsWith('price request —')) return 'Price Request';
  if (/\bquot(e|ation)/.test(s)) return 'Quotation';
  if (s.includes('warranty')) return 'Warranty';
  if (s.includes('service')) return 'Service';
  if (s.includes('sales')) return 'Sales';
  if (s.includes('product')) return 'Product';
  return 'Contact';
}
/** Sends every website form submission to the official company email (admin setting), after the row is saved. */
export async function sendInquiryEmail(row, { send = sendMail, env = process.env, logger = console, officialEmail = '' } = {}) {
  try {
    const to = [officialEmail, env.ORDER_ADMIN_EMAIL, env.SMTP_USER].find(v => v && EMAIL.test(v));
    if (!to) throw new Error('Recipient unavailable');
    const type = inquiryType(row.subject);
    const when = new Date(row.created_at || Date.now()).toLocaleString('en-GB', { timeZone: 'Asia/Dubai', dateStyle: 'medium', timeStyle: 'short' });
    const text = [
      `New ${type} inquiry from the Captain Marine website`, '',
      `Type: ${type}`, `Submitted: ${when} (UAE time)`, `Name: ${row.name}`, `Email: ${row.email}`, `Phone: ${row.phone || '—'}`, `Subject: ${row.subject}`, '',
      String(row.message || ''), '',
      `View or update it in Admin > Customer Inquiries: ${env.SITE_URL || ''}/admin/inquiries`,
    ].join('\n');
    const html = emailLayout({ title: `New ${type} inquiry`, reference: `Reference: ${row.id}`, site: env.SITE_URL, actionPath: '/admin/inquiries', actionLabel: 'View inquiry',
      content: mailSection('Customer details', mailDetails([['Submitted', `${when} (UAE time)`], ['Name', row.name], ['Email', row.email], ['Phone', row.phone || '—'], ['Subject', row.subject]])) + mailSection('Message', mailText(row.message)), footer: to });
    const sent = await send({ to, subject: `Captain Marine — ${type} inquiry: ${row.subject}`, text, html });
    if (!sent) throw new Error('SMTP unavailable');
    logger.info(`[inquiry-mail] SMTP accepted id=${row.id}`);
    return true;
  } catch {
    logger.error(`[inquiry-mail] delivery failed id=${row.id}; inquiry remains in Admin > Customer Inquiries`);
    return false;
  }
}
