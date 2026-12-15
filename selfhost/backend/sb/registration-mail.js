// Informational only; account creation has already committed before this runs.
import { mkdir, open, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { emailLayout, mailText } from './email-layout.js';

export function registrationMessage(user, env = process.env) {
  const meta = typeof user.raw_user_meta_data === 'string' ? JSON.parse(user.raw_user_meta_data) : (user.raw_user_meta_data || {});
  const name = String(meta.full_name || 'Customer').slice(0, 120);
  const text = `Welcome to Captain Marine UAE, ${name}!\n\nYour account has been successfully created. You can now log in and start shopping.\n\nThank you for choosing Captain Marine UAE.`;
  return { to: user.email, subject: 'Welcome to Captain Marine UAE — Your account is ready', text,
    html: emailLayout({ title: 'Welcome to Captain Marine UAE', site: env.SITE_URL,
      content: `<p>${mailText(`Dear ${name},`)}</p><p>Your account has been successfully created.</p><p>You can now log in to your account and start shopping.</p><p>Thank you for choosing Captain Marine UAE.</p>` }) };
}

export async function sendRegistrationEmail(user, { send, env = process.env, receiptDir, failedBeforeData, logger = console, retryDelays = [3000, 15000, 60000], schedule = (fn, ms) => setTimeout(fn, ms) } = {}) {
  if (!send || !failedBeforeData) {
    const mail = await import('./mail.js');
    send ||= mail.sendMail;
    failedBeforeData ||= mail.failedBeforeData;
  }
  const root = receiptDir || join(resolve(env.UPLOADS_DIR || 'uploads'), '.order-mail');
  if (!/^[a-zA-Z0-9-]{1,100}$/.test(String(user.id || ''))) return { status: 'failed' };
  const file = join(root, `${user.id}-registration.json`);
  try {
    await mkdir(root, { recursive: true, mode: 0o700 });
    let handle;
    try { handle = await open(file, 'wx', 0o600); }
    catch (e) { if (e.code === 'EEXIST') return { status: 'duplicate_skipped' }; throw e; }
    try { await handle.writeFile(JSON.stringify({ status: 'sending' })); } finally { await handle.close(); }
    const message = registrationMessage(user, env);
    for (let attempt = 0; ; attempt++) {
      try {
        if (!await send(message)) throw new Error('Mail sender not configured');
        break;
      } catch (e) {
        const delay = retryDelays[attempt];
        if (delay === undefined || !failedBeforeData(e)) throw e;
        await writeFile(file, JSON.stringify({ status: 'retrying', attempt: attempt + 1 }), { mode: 0o600 });
        await new Promise(resolve => schedule(resolve, delay));
      }
    }
    await writeFile(file, JSON.stringify({ status: 'accepted', at: new Date().toISOString() }), { mode: 0o600 });
    return { status: 'accepted' };
  } catch (e) {
    await writeFile(file, JSON.stringify({ status: 'failed_or_uncertain' }), { mode: 0o600 }).catch(() => {});
    logger.error('[registration-mail] delivery failed', String(e.code || 'MAIL_FAILED').replace(/[^A-Z0-9_]/gi, ''));
    return { status: 'failed' };
  }
}