import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, access, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { brotliDecompressSync, gunzipSync } from 'node:zlib';
import { precompressStatic } from './precompress-static.mjs';

test('precompressed assets preserve exact content and leave pictures/small files unchanged', async () => {
  const root = await mkdtemp(join(tmpdir(), 'cm-compression-'));
  try {
    const content = 'const marine = "equipment";\n'.repeat(200);
    await writeFile(join(root, 'app.js'), content);
    await writeFile(join(root, 'photo.png'), content);
    await writeFile(join(root, 'small.css'), 'body{}');
    assert.equal(await precompressStatic(root), 1);
    assert.equal(brotliDecompressSync(await readFile(join(root, 'app.js.br'))).toString(), content);
    assert.equal(gunzipSync(await readFile(join(root, 'app.js.gz'))).toString(), content);
    await assert.rejects(access(join(root, 'photo.png.br')));
    await assert.rejects(access(join(root, 'small.css.gz')));
  } finally { await rm(root, { recursive: true, force: true }); }
});