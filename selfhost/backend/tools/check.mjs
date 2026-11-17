// Checks settings + database connection and prints fresh random secrets you can paste into .env.
import './env.mjs';
import mysql from 'mysql2/promise';
import { randomBytes } from 'node:crypto';
console.log('Node.js', process.version);
for (const k of ['SITE_URL', 'DB_NAME', 'DB_USER', 'DB_PASSWORD', 'JWT_SECRET', 'SERVICE_ROLE_KEY']) console.log(`${k}: ${process.env[k] ? 'set' : 'MISSING'}`);
console.log('Email (SMTP):', process.env.SMTP_HOST && process.env.SMTP_PASSWORD ? 'set' : 'not set');
console.log('Telegram:', process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID ? 'set' : 'not set');
try {
  const c = await mysql.createConnection({ host: process.env.DB_HOST || 'localhost', port: Number(process.env.DB_PORT || 3306), user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME });
  const [[r]] = await c.query("SELECT COUNT(*) n FROM information_schema.tables WHERE table_schema=DATABASE()");
  console.log(`Database: connected (${r.n} tables)`); await c.end();
} catch (e) { console.log('Database: NOT connected —', e.message); }
console.log('\nFresh secrets (only if you still need them):');
console.log('JWT_SECRET=' + randomBytes(32).toString('hex'));
console.log('SERVICE_ROLE_KEY=' + randomBytes(32).toString('hex'));
