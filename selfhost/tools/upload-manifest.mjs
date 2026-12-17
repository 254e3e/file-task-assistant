import { existsSync } from 'node:fs';
import { join } from 'node:path';

/** Exported storage rows must have matching bytes in a fresh standalone package. */
export function assertCatalogUploads(sql, uploads) {
  const paths = new Set();
  for (const match of sql.matchAll(/INSERT IGNORE INTO `storage_objects`[^\n]*?VALUES\s*\('catalog-images',\s*'([A-Za-z0-9_-]+\/[A-Za-z0-9_.-]+)'/g)) paths.add(match[1]);
  if ([...paths].some(name => name.startsWith('avatars/'))) throw new Error('[build] private customer avatars must not be exported in catalog-only data');
  const missing = [...paths].filter(name => !existsSync(join(uploads, 'catalog-images', name)));
  if (missing.length) throw new Error(`[build] ${missing.length} catalog uploads are missing from UPLOADS_SRC:\n${missing.join('\n')}`);
  return paths.size;
}