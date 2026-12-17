// Build-time sidecars avoid synchronous compression on the first visitor's request.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { promisify } from 'node:util';
import { brotliCompress, gzip, constants } from 'node:zlib';

const br = promisify(brotliCompress), gz = promisify(gzip);
const text = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg', '.xml', '.txt', '.webmanifest', '.ttf']);
export async function precompressStatic(root) {
  let count = 0;
  for (const entry of await readdir(root, { withFileTypes: true })) {
    const file = join(root, entry.name);
    if (entry.isDirectory()) { count += await precompressStatic(file); continue; }
    if (!entry.isFile() || !text.has(extname(entry.name))) continue;
    const raw = await readFile(file);
    if (raw.length <= 1024) continue;
    const [brotli, zipped] = await Promise.all([
      br(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } }),
      gz(raw, { level: 9 }),
    ]);
    await Promise.all([writeFile(file + '.br', brotli), writeFile(file + '.gz', zipped)]);
    count++;
  }
  return count;
}