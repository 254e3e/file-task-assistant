// Extra website submissions notify the owner without sharing order notification receipts.
import { sendMail } from './mail.js';
import { emailLayout, mailDetails, mailSection, mailText } from './email-layout.js';

export function submissionMessage(table, row, { officialEmail = '', env = process.env } = {}) {
  const to = [officialEmail, env.ORDER_ADMIN_EMAIL, env.SMTP_USER].find(v => /^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/.test(v || ''));
  if (!to) throw new Error('Owner email unavailable');
  const labels = { newsletter_subscribers: 'Newsletter subscription', product_reviews: 'Product review', return_requests: 'Return request' };
  const label = labels[table];
  if (!label) throw new Error('Unsupported submission');
  const section = { newsletter_subscribers: 'newsletter', product_reviews: 'reviews', return_requests: 'returns' }[table];
  const details = table === 'newsletter_subscribers' ? [`Email: ${row.email}`]
    : table === 'product_reviews' ? [`Customer: ${row.customer_name || 'Customer'}`, `Product: ${row.product_id}`, `Rating: ${row.rating}/5`, String(row.review_text || '')]
    : [`Customer: ${row.customer_name || 'Customer'}`, `Order: ${row.order_id}`, `Items: ${JSON.stringify(row.items || [])}`, `Reason: ${row.reason || ''}`];
  const fields = table === 'newsletter_subscribers' ? [['Email', row.email]]
    : table === 'product_reviews' ? [['Customer', row.customer_name || 'Customer'], ['Product', row.product_id], ['Rating', `${row.rating}/5`]]
    : [['Customer', row.customer_name || 'Customer'], ['Order', row.order_id], ['Items', (row.items || []).map(i => `${i.name || i.id} × ${i.qty}`).join('\n')]];
  const content = mailSection('Submission details', mailDetails(fields))
    + (table === 'product_reviews' ? mailSection('Review', mailText(row.review_text)) : table === 'return_requests' ? mailSection('Reason', mailText(row.reason)) : '');
  return { to, subject: `Captain Marine — ${label}`, text: [`New ${label.toLowerCase()} from the Captain Marine website`, `Reference: ${row.id}`, ...details, '', `Admin: ${env.SITE_URL || ''}/admin/${section}`].join('\n'),
    html: emailLayout({ title: label, reference: `Reference: ${row.id}`, content, site: env.SITE_URL, actionPath: `/admin/${section}`, footer: to }) };
}

export async function sendSubmissionEmail(table, row, { send = sendMail, logger = console, ...options } = {}) {
  try {
    if (!await send(submissionMessage(table, row, options))) throw new Error('SMTP unavailable');
    logger.info(`[submission-mail] SMTP accepted type=${table} id=${row.id}`);
    return true;
  } catch {
    logger.error(`[submission-mail] delivery failed type=${table} id=${row.id}; saved submission retained`);
    return false;
  }
}