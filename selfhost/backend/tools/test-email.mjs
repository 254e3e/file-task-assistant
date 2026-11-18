// Sends one test email using the SMTP settings in .env (to SMTP_USER, or TEST_EMAIL_TO if set).
import './env.mjs';
import nodemailer from 'nodemailer';
const { SMTP_HOST, SMTP_USER, SMTP_PASSWORD } = process.env;
if (!SMTP_HOST || !SMTP_USER || !SMTP_PASSWORD) { console.error('Fill SMTP_HOST, SMTP_USER and SMTP_PASSWORD in .env first.'); process.exit(1); }
const port = Number(process.env.SMTP_PORT || 465);
const to = process.env.TEST_EMAIL_TO || SMTP_USER;
const t = nodemailer.createTransport({ host: SMTP_HOST, port, secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465, auth: { user: SMTP_USER, pass: SMTP_PASSWORD }, connectionTimeout: 15000 });
try {
  await t.verify(); console.log(`SMTP login OK (${SMTP_HOST}:${port} as ${SMTP_USER}).`);
  await t.sendMail({ from: process.env.SMTP_FROM || SMTP_USER, to, subject: 'Captain Marine UAE — test email', text: 'This is a test email from your website server. Email settings are working.' });
  console.log(`Test email sent to ${to}. Check the inbox (and Spam).`);
} catch (e) {
  console.error('Email FAILED:', e.message);
  if (/auth|535|credentials/i.test(e.message)) console.error('-> SMTP_USER or SMTP_PASSWORD is wrong (use the full address info@... and the mailbox password).');
  else if (/ECONNREFUSED|ETIMEDOUT|ENOTFOUND|timeout/i.test(e.message)) console.error('-> Check SMTP_HOST and SMTP_PORT (try port 587 if 465 does not work).');
  process.exit(1);
}
