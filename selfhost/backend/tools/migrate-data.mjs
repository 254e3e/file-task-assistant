import { ROOT, dbConfig } from './env.mjs';
import mysql from 'mysql2/promise';
import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { inspectData, dataStatements, assertEmpty, assertCounts } from './migration-lib.mjs';

const q = name => '`' + name.replace(/`/g, '``') + '`';
const schema = await fs.readFile(join(ROOT, 'database/schema.sql'), 'utf8');
const known = [...schema.matchAll(/CREATE TABLE IF NOT EXISTS `([a-z_]+)`/g)].map(m => m[1]);
const manifest = JSON.parse(await fs.readFile(join(ROOT, 'database/migration-manifest.json'), 'utf8'));
const data = join(ROOT, 'database/data.sql');
const source = await inspectData(data);
if (source.sha256 !== manifest.data.sha256 || JSON.stringify(source.tables) !== JSON.stringify(manifest.data.tables)) throw new Error('Bundled source hash/counts differ from migration manifest.');
for (const table of Object.keys(source.tables)) if (!known.includes(table)) throw new Error('Unknown export table: ' + table);
const conn = await mysql.createConnection({ ...dbConfig(), multipleStatements: true, charset: 'utf8mb4', dateStrings: true });
let locked = false;
async function counts(tables) {
  const out = {};
  for (const table of tables) { const [[r]] = await conn.query(`SELECT COUNT(*) n FROM ${q(table)}`); out[table] = Number(r.n); }
  return out;
}
try {
  const [[lock]] = await conn.query("SELECT GET_LOCK(CONCAT('cm-initial-', DATABASE()), 0) acquired");
  if (Number(lock.acquired) !== 1) throw new Error('Another migration is running.');
  locked = true;
  const [existing] = await conn.query('SELECT TABLE_NAME name, ENGINE engine FROM information_schema.tables WHERE table_schema=DATABASE() AND table_type=\'BASE TABLE\'');
  const before = await counts(existing.map(t => t.name));
  console.log('Existing table counts: ' + JSON.stringify(before)); // never log values, SQL or credentials
  if (process.argv.includes('--verify')) {
    assertCounts(manifest.data.tables, before);
    console.log('Snapshot table counts verified; no data/schema changed. This checks counts, not later business edits.');
  } else {
    assertEmpty(before); // includes unknown tables; protects partial or existing installations
    // Existing schema is inspected before additive CREATE; missing required columns fail before inserts.
    const meta = JSON.parse(await fs.readFile(join(ROOT, 'sb/schema-meta.json'), 'utf8'));
    for (const table of existing.filter(t => known.includes(t.name))) {
      if (table.engine !== 'InnoDB') throw new Error('Transactional engine required: ' + table.name);
      const [cols] = await conn.query(`SHOW COLUMNS FROM ${q(table.name)}`);
      const have = new Set(cols.map(c => c.Field));
      for (const col of Object.keys(meta[table.name]?.columns || {})) if (!have.has(col)) throw new Error(`Incompatible existing schema: ${table.name}.${col}; no data imported`);
    }
    await conn.query(schema); // DDL creates missing tables only; DDL is not rolled back
    await conn.beginTransaction();
    let n = 0;
    try {
      for await (const item of dataStatements(data)) {
        try { await conn.query(item.sql); }
        catch { throw new Error(`Import failed at line ${item.line} (${item.table}); data transaction will roll back`); }
        if (++n % 500 === 0) console.log(`${n} rows imported (not committed yet)`);
      }
      assertCounts(manifest.data.tables, await counts(Object.keys(manifest.data.tables)));
      // Every registered file must exist; source/destination media checks happen separately by SHA-256.
      const uploads = process.env.UPLOADS_DIR || join(ROOT, 'uploads');
      const [objects] = await conn.query('SELECT bucket,name FROM storage_objects ORDER BY bucket,name');
      const { inside, assertNoSymlink } = await import('./migration-lib.mjs');
      for (const o of objects) {
        const name = `${o.bucket}/${o.name}`;
        await assertNoSymlink(uploads, name);
        if (!(await fs.stat(inside(uploads, name))).isFile()) throw new Error('Registered media missing; no data committed');
      }
      await conn.commit();
      console.log(`Committed ${n} rows. All imported table counts and ${objects.length} storage files verified.`);
    } catch (e) { await conn.rollback(); throw e; }
  }
} finally {
  if (locked) await conn.query("SELECT RELEASE_LOCK(CONCAT('cm-initial-', DATABASE()))");
  await conn.end();
}
