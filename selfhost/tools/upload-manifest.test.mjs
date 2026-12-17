import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { assertCatalogUploads } from './upload-manifest.mjs';

test('a standalone build refuses catalog storage rows without their files', () => {
  const root = mkdtempSync(join(tmpdir(), 'cm-upload-manifest-'));
  const sql = "INSERT IGNORE INTO `storage_objects` (`bucket`,`name`,`mime`,`size`,`created_at`) VALUES ('catalog-images','2026-12-17/photo.webp','image/webp',12,NULL);";
  try {
    assert.throws(() => assertCatalogUploads(sql, root), /1 catalog uploads are missing/);
    mkdirSync(join(root, 'catalog-images', '2026-12-17'), { recursive: true });
    writeFileSync(join(root, 'catalog-images', '2026-12-17', 'photo.webp'), 'picture');
    assert.equal(assertCatalogUploads(sql, root), 1);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('catalog-only packages reject customer avatar records', () => {
  const sql = "INSERT IGNORE INTO `storage_objects` (`bucket`,`name`) VALUES ('catalog-images','avatars/customer.jpg');";
  assert.throws(() => assertCatalogUploads(sql, tmpdir()), /private customer avatars/);
});