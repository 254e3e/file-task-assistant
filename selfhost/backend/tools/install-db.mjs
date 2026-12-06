// Creates any missing tables and, only on an EMPTY database, imports the bundled store data.
// Safe to run on a live database: it never deletes or overwrites existing rows.
import { ROOT, dbConfig } from './env.mjs';
import mysql from 'mysql2/promise';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
const conn = await mysql.createConnection({ ...dbConfig(), multipleStatements: true, charset: 'utf8mb4' });
await conn.query(readFileSync(join(ROOT, 'database/schema.sql'), 'utf8'));
console.log('Tables ready.');
// Empty = no accounts AND no catalog rows (the shareable package ships catalog data without accounts).
const [[{ n }]] = await conn.query('SELECT (SELECT COUNT(*) FROM auth_users) + (SELECT COUNT(*) FROM catalog_items) n');
const data = join(ROOT, 'database/data.sql');
if (Number(n) === 0 && existsSync(data)) { await conn.query(readFileSync(data, 'utf8')); console.log('Existing store data imported.'); }
else console.log(Number(n) ? 'Data already present — not imported again.' : 'No data file found.');
await conn.end();
