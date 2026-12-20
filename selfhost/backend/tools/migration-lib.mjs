import { createReadStream } from 'node:fs';
import { promises as fs } from 'node:fs';
import { createHash } from 'node:crypto';
import { createInterface } from 'node:readline';
import { resolve, sep, dirname } from 'node:path';

export async function hashFile(file) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}
export function inside(root, name) {
  if (!name || name.includes('\\') || name.split('/').some(p => p === '..' || p === '') || name.startsWith('/')) throw new Error('Unsafe media path');
  const file = resolve(root, name);
  if (!file.startsWith(resolve(root) + sep)) throw new Error('Unsafe media path');
  return file;
}
export async function assertNoSymlink(root, name = '') {
  // Inspect ancestors too, before creating a persistent destination beneath them.
  const full = resolve(root, name);
  let at = sep;
  for (const part of full.split(sep).filter(Boolean)) {
    at = resolve(at, part);
    try { if ((await fs.lstat(at)).isSymbolicLink()) throw new Error('Media/backup symlinks are not allowed'); }
    catch (e) { if (e.code !== 'ENOENT') throw e; }
  }
}
export async function assertPrivatePath(path, appRoot, publicRoots = []) {
  const full = resolve(path);
  await assertNoSymlink(full);
  // Conventional public document trees plus explicit custom public roots.
  if (full.split(sep).some(p => ['public_html', 'htdocs', 'www'].includes(p.toLowerCase()))) throw new Error('Private destination cannot be inside a public document root');
  for (const root of [appRoot, ...publicRoots].filter(Boolean)) {
    const base = resolve(root);
    if (full === base || full.startsWith(base + sep)) throw new Error('Private destination must be outside application/public roots');
    const canonical = await fs.realpath(base).catch(() => base);
    if (full === canonical || full.startsWith(canonical + sep)) throw new Error('Private destination must be outside application/public roots');
  }
}
// The bundled export deliberately emits one complete INSERT per line; not a general SQL dump interpreter.
export async function* dataStatements(file) {
  const lines = createInterface({ input: createReadStream(file), crlfDelay: Infinity });
  let lineNo = 0;
  for await (const raw of lines) {
    lineNo++;
    const line = raw.trim();
    if (!line || line.startsWith('--') || /^SET (NAMES utf8mb4|FOREIGN_KEY_CHECKS=[01]);$/.test(line)) continue;
    const m = line.match(/^INSERT (?:IGNORE )?INTO `([a-z_]+)` \([\s\S]+\) VALUES \([\s\S]+\);$/);
    if (!m || line.length > 8 * 1024 * 1024) throw new Error(`Unsupported export statement at line ${lineNo}`);
    yield { table: m[1], sql: line.replace(/^INSERT IGNORE /, 'INSERT '), line: lineNo };
  }
}
export async function inspectData(file) {
  const tables = {};
  for await (const item of dataStatements(file)) tables[item.table] = (tables[item.table] || 0) + 1;
  return { sha256: await hashFile(file), tables };
}
export async function listMedia(root, prefix = '') {
  const files = [];
  for (const item of (await fs.readdir(root, { withFileTypes: true })).sort((a,b) => a.name.localeCompare(b.name))) {
    const name = prefix ? `${prefix}/${item.name}` : item.name;
    if (item.isSymbolicLink()) throw new Error('Media symlinks are not allowed');
    if (item.isDirectory()) files.push(...await listMedia(resolve(root, item.name), name));
    else if (item.isFile()) files.push(name);
  }
  return files;
}
export async function verifyMedia(source, entries) {
  for (const entry of entries) {
    const file = inside(source, entry.path);
    await assertNoSymlink(source, entry.path);
    const st = await fs.stat(file);
    if (!st.isFile() || st.size !== entry.bytes || await hashFile(file) !== entry.sha256) throw new Error(`Media verification failed: ${entry.path}`);
  }
  return entries.length;
}
export async function copyMedia(source, target, entries) {
  await verifyMedia(source, entries); // entire source checked before any copy
  await assertNoSymlink(target);
  await fs.mkdir(target, { recursive: true, mode: 0o700 });
  for (const entry of entries) {
    const file = inside(target, entry.path);
    await assertNoSymlink(target, entry.path);
    try {
      await fs.access(file);
      if (await hashFile(file) !== entry.sha256) throw new Error(`Existing media differs; nothing overwritten: ${entry.path}`);
    } catch (e) { if (e.code !== 'ENOENT') throw e; }
  }
  for (const entry of entries) {
    const file = inside(target, entry.path);
    await fs.mkdir(dirname(file), { recursive: true, mode: 0o700 });
    try { await fs.copyFile(inside(source, entry.path), file, 1 /* COPYFILE_EXCL */); }
    catch (e) { if (e.code !== 'EEXIST') throw e; }
  }
  return verifyMedia(target, entries);
}
export function assertEmpty(counts) {
  if (Object.values(counts).some(n => Number(n) !== 0)) throw new Error('Database is not empty. No records changed. Back up and restore privately into a separate database; do not run initial import on production.');
}
export function assertCounts(expected, actual) {
  for (const [table, n] of Object.entries(expected)) if (Number(actual[table]) !== Number(n)) throw new Error(`Count mismatch: ${table}; expected ${n}, got ${actual[table]}`);
}
