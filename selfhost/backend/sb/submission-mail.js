// Extra website submissions notify the owner without sharing order notification receipts.
import { sendMail } from './mail.js';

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
  return { to, subject: `Captain Marine — ${label}`, text: [`New ${label.toLowerCase()} from the Captain Marine website`, `Reference: ${row.id}`, ...details, '', `Admin: ${env.SITE_URL || ''}/admin/${section}`].join('\n') };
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