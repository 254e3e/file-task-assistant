// cPanel-only SMTP order notifications. Receipt files are private, persistent and claimed atomically.
import { mkdir, open, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { failedBeforeData, sendMail } from './mail.js';
import { emailLayout, mailDetails, mailItems, mailSection, mailText } from './email-layout.js';

const appRoot = fileURLToPath(new URL('../', import.meta.url));
const money = (v) => `AED ${Number(v || 0).toFixed(2)}`;
const address = (v) => {
  const s = String(v || '').trim();
  if (!/^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/.test(s)) throw new Error('Invalid notification recipient');
  return s;
};

const validEmail = (v) => /^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/.test(String(v || '').trim());

// The official company email (Admin > Contact & Communication) receives the owner copy and is shown to customers; cPanel settings are only a fallback.
export function orderMessage(order, kind, env = process.env, officialEmail = '') {
  const official = validEmail(officialEmail) ? String(officialEmail).trim() : '';
  const billing = order.billing || {};
  const name = [billing.first_name, billing.last_name].filter(Boolean).join(' ') || order.customer_name || 'Customer';
  const to = address(kind === 'customer' ? billing.email : official || env.ORDER_ADMIN_EMAIL || env.SMTP_USER);
  const contact = official || env.ORDER_CONTACT_EMAIL || env.SMTP_USER || '';
  const lines = (Array.isArray(order.items) ? order.items : []).map((item) => `${item.name} | Quantity: ${item.qty} | ${money(item.price)} | ${money(Number(item.price) * Number(item.qty))}`);
  const heading = kind === 'customer' ? 'Your order has been received' : 'New customer order';
  const text = [heading, `Order: ${order.order_number}`, `Customer: ${name}`, `Status: ${order.status || 'pending'}`, ...lines,
    `Subtotal: ${money(order.subtotal)}`, `Discount: ${money(order.discount)}`, `Shipping: ${money(order.shipping_fee)}`, `VAT: ${money(order.vat_amount)}`, `Total: ${money(order.total)}`,
    order.quote_required ? 'International shipping charges will be confirmed separately.' : '',
    `Contact: ${contact}`, env.ORDER_CONTACT_PHONE || '', env.SITE_URL || ''].filter(Boolean).join('\n');
  return { to, subject: `Captain Marine UAE — ${kind === 'customer' ? 'Order received' : 'New order'} ${order.order_number}`, text,
    html: emailLayout({ title: heading, reference: `Order ${order.order_number}`, site: env.SITE_URL,
      actionPath: kind === 'admin' ? '/admin/orders' : '',
      content: mailSection('Order details', mailDetails([['Customer', name], ['Status', order.status || 'pending'], ['Email', billing.email], ['Phone', billing.phone], ['Delivery', order.shipping_label]]))
        + mailSection('Products', mailItems(Array.isArray(order.items) ? order.items : [], money))
        + mailSection('Order summary', mailDetails([['Subtotal', money(order.subtotal)], ['Discount', money(order.discount)], ['Shipping', order.quote_required ? 'To be confirmed separately' : money(order.shipping_fee)], ['VAT', money(order.vat_amount)], ['Total', money(order.total)]]))
        + (order.notes ? mailSection('Notes', mailText(order.notes)) : ''),
      footer: ['Thank you for choosing Captain Marine.', contact, env.ORDER_CONTACT_PHONE || ''].filter(Boolean).join('\n'),
    }) };
}

// Failures where the mail server never received the message are retried later (nothing can be sent twice); the rest stay logged for manual follow-up.
// Short first waits: most failures are a mail-server connection that closed while idle and work again at once.
export const RETRY_DELAYS_MS = [3000, 15000, 60000];
export async function sendOrderEmails(order, { send = sendMail, env = process.env, receiptDir, logger = console, officialEmail = '', kinds = ['admin', 'customer'], retryDelays = RETRY_DELAYS_MS, schedule = (fn, ms) => { const t = setTimeout(fn, ms); t.unref?.(); } } = {}) {
  if (!/^[a-zA-Z0-9-]{1,100}$/.test(String(order.id || ''))) throw new Error('Invalid order receipt ID');
  const root = receiptDir || join(resolve(env.UPLOADS_DIR || join(appRoot, 'uploads')), '.order-mail');
  return Promise.all(kinds.map(async (kind) => {
    const file = join(root, `${order.id}-${kind}.json`);
    let claimed = false;
    try {
      const message = orderMessage(order, kind, env, officialEmail);
      await mkdir(root, { recursive: true, mode: 0o700 });
      let handle;
      try { handle = await open(file, 'wx', 0o600); }
      catch (e) { if (e.code === 'EEXIST') return { kind, status: 'duplicate_skipped' }; throw e; }
      claimed = true;
      try { await handle.writeFile(JSON.stringify({ status: 'sending', order: order.order_number, at: new Date().toISOString() })); }
      finally { await handle.close(); }
      let accepted;
      for (let attempt = 0; ; attempt++) {
        try { accepted = await send(message); break; }
        catch (e) {
          const delay = retryDelays[attempt];
          if (delay === undefined || !failedBeforeData(e)) throw e;
          const code = String(e.code || 'MAIL_FAILED').replace(/[^A-Z0-9_]/gi, '').slice(0, 60);
          await writeFile(file, JSON.stringify({ status: 'retrying', attempt: attempt + 1, code, order: order.order_number, at: new Date().toISOString() }), { mode: 0o600 });
          logger.warn?.(`[order-mail] ${kind} not delivered to the mail server (code=${code}); retry ${attempt + 1} in ${Math.round(delay / 1000)}s order=${order.order_number}`);
          await new Promise((r) => schedule(r, delay));
        }
      }
      if (!accepted) throw new Error('SMTP is not configured or recipient was not accepted');
      await writeFile(file, JSON.stringify({ status: 'accepted', order: order.order_number, at: new Date().toISOString() }), { mode: 0o600 });
      logger.info(`[order-mail] ${kind} SMTP accepted order=${order.order_number}`);
      return { kind, status: 'accepted' };
    } catch (e) {
      // No automatic resend: a disconnect after SMTP DATA may mean delivery already happened.
      const code = String(e.code || 'MAIL_FAILED').replace(/[^A-Z0-9_]/gi, '').slice(0, 60);
      const responseCode = Number(e.responseCode) || null;
      if (claimed) await writeFile(file, JSON.stringify({ status: 'failed_or_uncertain', code, responseCode, order: order.order_number, at: new Date().toISOString() }), { mode: 0o600 }).catch(() => {});
      logger.error(`[order-mail] ${kind} failed order=${order.order_number} code=${code} smtp=${responseCode || 'unknown'}; check SMTP settings and Track Delivery`);
      return { kind, status: 'failed_or_uncertain' };
    }
  }));
}