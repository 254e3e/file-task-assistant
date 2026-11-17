// Creates all tables and imports your existing data (alternative to phpMyAdmin import). Safe to run twice.
import './env.mjs';
import { ROOT } from './env.mjs';
import mysql from 'mysql2/promise';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
const conn = await mysql.createConnection({ host: process.env.DB_HOST || 'localhost', port: Number(process.env.DB_PORT || 3306), user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME, multipleStatements: true, charset: 'utf8mb4' });
await conn.query(readFileSync(join(ROOT, 'database/schema.sql'), 'utf8'));
console.log('Tables ready.');
const [[{ n }]] = await conn.query('SELECT COUNT(*) n FROM auth_users');
const data = join(ROOT, 'database/data.sql');
if (Number(n) === 0 && existsSync(data)) { await conn.query(readFileSync(data, 'utf8')); console.log('Existing store data imported.'); }
else console.log(Number(n) ? 'Data already present — not imported again.' : 'No data file found.');
await conn.end();
