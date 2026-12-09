// Price requests have independent persistent receipts; SMTP uncertainty never causes an automatic duplicate.
import { mkdir, open, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { sendMail } from './mail.js';
import { sendInquiryEmail } from './inquiry-mail.js';
import { emailLayout, mailSection, mailText } from './email-layout.js';

export async function sendPriceRequestEmails(row, { send = sendMail, env = process.env, officialEmail = '', logger = console, receiptDir, kinds = ['admin', 'customer'] } = {}) {
  if (!/^[a-f0-9-]{36}$/.test(String(row.id))) throw new Error('Invalid price request id');
  const root = receiptDir || join(resolve(env.UPLOADS_DIR || 'uploads'), '.price-request-mail');
  return Promise.all(kinds.map(async kind => {
    const file = join(root, `${row.id}-${kind}.json`);
    let claimed = false;
    try {
      await mkdir(root, { recursive: true, mode: 0o700 });
      let handle;
      try { handle = await open(file, 'wx', 0o600); }
      catch (e) { if (e.code === 'EEXIST') return { kind, status: 'duplicate_skipped' }; throw e; }
      claimed = true;
      try { await handle.writeFile(JSON.stringify({ status: 'sending' })); } finally { await handle.close(); }
      let accepted;
      if (kind === 'admin') accepted = await sendInquiryEmail(row, { send, env, logger, officialEmail });
      else {
        if (!/^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/.test(String(row.email))) throw new Error('Invalid recipient');
        const confirmation = 'Your price request has been received. Our team will review your requirements and assist you as soon as possible.';
        accepted = await send({ to: row.email, subject: 'Captain Marine UAE — Your price request has been received',
          text: `Dear ${row.name},\n\n${confirmation}\n\n${row.message}\n\nReference: ${row.id}\n${officialEmail}`,
          html: emailLayout({ title: 'Thank you for your price request', reference: `Reference: ${row.id}`, site: env.SITE_URL,
            content: mailSection(`Dear ${row.name}`, mailText(confirmation)) + mailSection('Your request', mailText(row.message)), footer: `Captain Marine UAE\n${officialEmail}` }),
        });
      }
      if (!accepted) throw new Error('SMTP unavailable');
      await writeFile(file, JSON.stringify({ status: 'accepted' }), { mode: 0o600 });
      logger.info(`[price-request-mail] ${kind} accepted id=${row.id}`);
      return { kind, status: 'accepted' };
    } catch {
      if (claimed) await writeFile(file, JSON.stringify({ status: 'failed_or_uncertain' }), { mode: 0o600 }).catch(() => {});
      logger.error(`[price-request-mail] ${kind} failed id=${row.id}; request stays in admin`);
      return { kind, status: 'failed_or_uncertain' };
    }
  }));
}