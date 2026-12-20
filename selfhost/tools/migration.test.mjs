import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm, symlink } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { hashFile, inspectData, assertEmpty, assertCounts, copyMedia, verifyMedia, inside, assertPrivatePath } from '../backend/tools/migration-lib.mjs';

test('initial import refuses any populated table, including partial and non-catalog data', () => {
  assert.doesNotThrow(() => assertEmpty({ catalog_items: 0, auth_users: 0 }));
  for (const table of ['checkout_orders','customer_addresses','inventory_levels','unknown_business']) assert.throws(() => assertEmpty({ catalog_items: 0, [table]: 1 }), /not empty/);
});
test('migration verification rejects missing records, not just a successful connection', () => {
  assert.doesNotThrow(() => assertCounts({ catalog_items:728, storage_objects:1679 }, { catalog_items:728, storage_objects:1679 }));
  assert.throws(() => assertCounts({ catalog_items:728 }, { catalog_items:727 }), /Count mismatch/);
});
test('streamed exported inserts count records; arbitrary SQL and multiline dumps fail closed', async () => {
  const dir = await mkdtemp(join(tmpdir(),'cm-sql-'));
  try {
    const file = join(dir,'data.sql');
    await writeFile(file,"-- snapshot\nSET NAMES utf8mb4;\nINSERT INTO `catalog_items` (`id`) VALUES ('one');\nINSERT IGNORE INTO `storage_objects` (`name`) VALUES ('one.webp');\n");
    assert.deepEqual((await inspectData(file)).tables, { catalog_items:1, storage_objects:1 });
    await writeFile(file,"DROP TABLE `catalog_items`;\n");
    await assert.rejects(inspectData(file), /Unsupported/);
  } finally { await rm(dir,{recursive:true,force:true}); }
});
test('media migration is byte-preserving and repeat-safe; conflicts and source damage never overwrite originals', async () => {
  const dir = await mkdtemp(join(tmpdir(),'cm-media-'));
  try {
    const source=join(dir,'source'),dest=join(dir,'dest');
    await mkdir(source);await mkdir(dest);await writeFile(join(source,'photo.webp'),'original image');
    const entries=[{path:'photo.webp',bytes:14,sha256:await hashFile(join(source,'photo.webp'))}];
    assert.equal(await copyMedia(source,dest,entries),1);
    assert.equal(await copyMedia(source,dest,entries),1);
    assert.equal(await readFile(join(source,'photo.webp'),'utf8'),'original image');
    await writeFile(join(dest,'photo.webp'),'existing business image');
    await assert.rejects(copyMedia(source,dest,entries),/nothing overwritten/);
    assert.equal(await readFile(join(dest,'photo.webp'),'utf8'),'existing business image');
    await writeFile(join(source,'photo.webp'),'damaged');
    await assert.rejects(verifyMedia(source,entries),/verification failed/);
  } finally { await rm(dir,{recursive:true,force:true}); }
});
test('media rejects traversal and symlinks to files outside persistent storage', async () => {
  assert.throws(()=>inside('/safe','../secret'),/Unsafe/);
  const dir = await mkdtemp(join(tmpdir(),'cm-link-'));
  try {
    await mkdir(join(dir,'source'));await writeFile(join(dir,'private'),'private');
    await symlink(join(dir,'private'),join(dir,'source','photo.webp'));
    await assert.rejects(verifyMedia(join(dir,'source'),[{path:'photo.webp',bytes:7,sha256:await hashFile(join(dir,'private'))}]),/symlinks/);
  } finally { await rm(dir,{recursive:true,force:true}); }
});

test('private backups/media reject public roots and symlink ancestors before any write', async () => {
  const dir = await mkdtemp(join(tmpdir(),'cm-private-'));
  try {
    const app=join(dir,'app'),outside=join(dir,'private');
    await mkdir(app);await mkdir(outside);
    await assertPrivatePath(join(outside,'backup.sql'),app);
    await assert.rejects(assertPrivatePath(join(dir,'public_html','export.txt'),app),/public document/);
    await assert.rejects(assertPrivatePath(join(dir,'custom-web','export.sql'),app,[join(dir,'custom-web')]),/public roots/);
    await symlink(outside,join(dir,'alias'));
    await assert.rejects(assertPrivatePath(join(dir,'alias','nested','backup.sql'),app),/symlinks/);
    await assert.rejects(copyMedia(outside,join(dir,'alias','nested'),[]),/symlinks/);
  } finally { await rm(dir,{recursive:true,force:true}); }
});
