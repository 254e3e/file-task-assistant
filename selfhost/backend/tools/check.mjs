// Health check: settings, database connection, tables, store data, and every admin sign-in. Changes nothing.
import { dbConfig, envFileFound, ENV_FILE } from './env.mjs';
import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { ROOT } from './env.mjs';

let problems = 0;
const ok = (m) => console.log('  OK   ' + m);
const bad = (m) => { problems++; console.log('  FIX  ' + m); };
const info = (m) => console.log('  ..   ' + m);

console.log('\n1) Settings');
info(`Node.js ${process.version} (needs 20 or newer)`);
if (Number(process.versions.node.split('.')[0]) < 20) bad('Choose Node.js 20 or 22 in cPanel > Setup Node.js App.');
envFileFound ? ok(`.env found: ${ENV_FILE}`) : bad(`.env not found at ${ENV_FILE} (copy .env.example to .env)`);
for (const k of ['SITE_URL', 'DB_NAME', 'DB_USER', 'DB_PASSWORD']) process.env[k] ? ok(`${k} is set`) : bad(`${k} is empty`);
try { const u = new URL(process.env.SITE_URL); u.protocol === 'https:' ? ok(`SITE_URL = ${u.origin}`) : bad('SITE_URL should start with https://'); if (u.pathname !== '/') bad('SITE_URL must be only the domain, e.g. https://captainmarineuae.com'); }
catch { bad('SITE_URL is not a valid address, e.g. https://captainmarineuae.com'); }
for (const k of ['JWT_SECRET', 'SERVICE_ROLE_KEY']) String(process.env[k] || '').length >= 32 ? ok(`${k} is set`) : info(`${k} empty: the app creates one automatically (.runtime-secrets)`);
process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD ? ok(`Email (SMTP) set: ${process.env.SMTP_HOST}:${process.env.SMTP_PORT || 465} as ${process.env.SMTP_USER}`) : info('Email (SMTP) not set (optional)');
process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID ? ok('Telegram set') : info('Telegram not set (optional)');
if (process.env.TELEGRAM_BOT_TOKEN && !/^\d+:[\w-]{30,}$/.test(process.env.TELEGRAM_BOT_TOKEN)) bad('TELEGRAM_BOT_TOKEN looks wrong (format 123456789:ABC...)');

console.log('\n2) Database');
let c;
try { c = await mysql.createConnection(dbConfig()); const [[r]] = await c.query('SELECT VERSION() v, DATABASE() d'); ok(`Connected to "${r.d}" (server ${r.v})`); }
catch (e) { bad(`Cannot connect: ${e.message}`); console.log(`\nResult: ${problems} problem(s).`); process.exit(1); }
const expected = [...readFileSync(join(ROOT, 'database/schema.sql'), 'utf8').matchAll(/CREATE TABLE IF NOT EXISTS `([a-z_]+)`/g)].map((m) => m[1]);
const [tables] = await c.query('SELECT table_name t FROM information_schema.tables WHERE table_schema=DATABASE()');
const have = new Set(tables.map((r) => r.t || r.TABLE_NAME));
const missingT = expected.filter((t) => !have.has(t));
missingT.length ? bad(`Missing tables: ${missingT.join(', ')} (run "install-database"; it never deletes data)`) : ok(`All ${expected.length} tables present`);
const count = async (sql) => { try { const [[r]] = await c.query(sql); return Number(r.n); } catch { return '?'; } };
info(`Accounts: ${await count('SELECT COUNT(*) n FROM auth_users')} | Customers: ${await count('SELECT COUNT(*) n FROM auth_users u WHERE NOT EXISTS (SELECT 1 FROM admin_access a WHERE a.user_id=u.id)')} | Orders: ${await count('SELECT COUNT(*) n FROM checkout_orders')} | Admin product edits: ${await count('SELECT COUNT(*) n FROM catalog_items')}`);
const [[ix]] = missingT.includes('checkout_orders') ? [[{ n: 0 }]] : await c.query("SELECT COUNT(*) n FROM information_schema.statistics WHERE table_schema=DATABASE() AND table_name='checkout_orders' AND column_name='submission_id'");
Number(ix.n) ? ok('Duplicate-order protection index present') : bad('checkout_orders.submission_id index missing (run "install-database")');

console.log('\n3) Admin sign-in');
if (missingT.length) { bad('Skipped: tables are missing. Run "install-database" first, then "create-admin", then "check" again.'); await c.end(); console.log(`\nResult: ${problems} problem(s) — see FIX lines above.`); process.exit(1); }
const [admins] = await c.query(`SELECT n.username, n.user_id, u.email, u.encrypted_password h, u.email_confirmed_at conf, u.banned_until ban, a.active, a.role
  FROM admin_login_names n LEFT JOIN auth_users u ON u.id=n.user_id LEFT JOIN admin_access a ON a.user_id=n.user_id ORDER BY n.username`);
if (!admins.length) bad('No admin username exists. Run "create-admin".');
const testUser = String(process.env.ADMIN_USERNAME || '').trim().toLowerCase(), testPw = String(process.env.ADMIN_PASSWORD || '');
for (const a of admins) {
  const issues = [];
  if (!a.email) issues.push('account missing');
  if (a.email && !/^\$2[abxy]\$\d\d\$/.test(String(a.h || ''))) issues.push('no valid password');
  if (a.email && !a.conf) issues.push('not confirmed');
  if (a.ban) issues.push('blocked');
  if (!Number(a.active)) issues.push('access not active');
  if (testUser === a.username && testPw && a.h) issues.push((await bcrypt.compare(testPw, String(a.h))) ? '' : 'ADMIN_PASSWORD in .env does NOT match');
  const list = issues.filter(Boolean);
  list.length ? bad(`"${a.username}" (${a.role || 'no role'}): ${list.join(', ')} -> run "create-admin" with this username`) : ok(`"${a.username}" (${a.role}) can sign in${testUser === a.username && testPw ? ' — password verified' : ''}`);
}
await c.end();
console.log(`\nResult: ${problems ? problems + ' problem(s) — see FIX lines above.' : 'everything looks good.'}`);
console.log('\nOptional fresh keys (only if you want to fill JWT_SECRET / SERVICE_ROLE_KEY yourself):');
console.log('JWT_SECRET=' + randomBytes(32).toString('hex'));
console.log('SERVICE_ROLE_KEY=' + randomBytes(32).toString('hex'));
