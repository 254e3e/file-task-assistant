// cPanel-only: sends the invoice the website prepared. "confirmed" sends are claimed once per order
// with a private receipt so retries/restarts never email the same confirmation twice.
import { mkdir, open, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sendMail, mailConfigured } from './mail.js';

const appRoot = fileURLToPath(new URL('../', import.meta.url));
const EMAIL = /^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/;

export async function sendInvoiceEmail(body, { send = sendMail, configured = mailConfigured, env = process.env, receiptDir, logger = console } = {}) {
  const { order_id, key, to, subject, html, text } = body || {};
  if (!/^[a-zA-Z0-9-]{1,100}$/.test(String(order_id || '')) || !/^[a-z0-9-]{1,60}$/.test(String(key || ''))) return { status: 'failed' };
  if (!EMAIL.test(String(to || '')) || typeof html !== 'string' || html.length > 500000 || typeof subject !== 'string') return { status: 'failed' };
  if (!configured()) return { status: 'not_configured' };
  const root = receiptDir || join(resolve(env.UPLOADS_DIR || join(appRoot, 'uploads')), '.order-mail');
  let file = null;
  if (key === 'confirmed') {
    file = join(root, `${order_id}-invoice-confirmed.json`);
    await mkdir(root, { recursive: true, mode: 0o700 });
    let handle;
    try { handle = await open(file, 'wx', 0o600); }
    catch (e) { if (e.code === 'EEXIST') return { status: 'duplicate_skipped' }; throw e; }
    try { await handle.writeFile(JSON.stringify({ status: 'sending', at: new Date().toISOString() })); } finally { await handle.close(); }
  }
  try {
    const ok = await send({ to, subject: subject.slice(0, 300), html, text: String(text || '').slice(0, 50000) });
    if (!ok) throw new Error('SMTP not accepted');
    if (file) await writeFile(file, JSON.stringify({ status: 'accepted', at: new Date().toISOString() }), { mode: 0o600 });
    logger.info(`[invoice-mail] accepted order=${order_id}`);
    return { status: 'accepted' };
  } catch (e) {
    if (file) await writeFile(file, JSON.stringify({ status: 'failed_or_uncertain', at: new Date().toISOString() }), { mode: 0o600 }).catch(() => {});
    logger.error(`[invoice-mail] failed order=${order_id} code=${String(e.code || 'MAIL_FAILED').replace(/[^A-Z0-9_]/gi, '')}`);
    return { status: 'failed' };
  }
}
