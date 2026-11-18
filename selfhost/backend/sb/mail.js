// Optional SMTP email (password reset, confirmation, invites). Configure SMTP_* in .env.
import nodemailer from 'nodemailer';
let transport;
export const mailConfigured = () => Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD);
export async function sendMail({ to, subject, text, html }) {
  if (!mailConfigured()) { console.warn('[mail] SMTP not configured; email to', to, 'not sent'); return false; }
  if (!transport) {
    const port = Number(process.env.SMTP_PORT || 465);
    transport = nodemailer.createTransport({ host: process.env.SMTP_HOST, port, secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465, auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }, connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000 });
  }
  const result = await transport.sendMail({ from: process.env.SMTP_FROM || process.env.SMTP_USER, to, subject, text, html });
  if (!result.accepted?.length || result.rejected?.length) throw Object.assign(new Error('SMTP rejected recipient'), { code: 'RECIPIENT_REJECTED' });
  return true;
}
