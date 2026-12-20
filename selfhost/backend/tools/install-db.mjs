// Initial packages use the streamed, transactional migration. Lightweight updates never import catalog data.
import { ROOT, dbConfig } from './env.mjs';
import mysql from 'mysql2/promise';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
if (existsSync(join(ROOT, 'database/data.sql'))) {
  if (!existsSync(join(ROOT, 'database/migration-manifest.json'))) throw new Error('Migration manifest missing; do not import an unverified snapshot.');
  await import('./migrate-data.mjs');
} else {
  const conn = await mysql.createConnection({ ...dbConfig(), multipleStatements: true, charset: 'utf8mb4' });
  try { await conn.query(readFileSync(join(ROOT, 'database/schema.sql'), 'utf8')); console.log('Missing tables created only; no rows imported, removed or replaced.'); }
  finally { await conn.end(); }
}
