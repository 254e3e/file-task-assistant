import { ROOT } from './env.mjs';
import { promises as fs } from 'node:fs';
import { resolve, join } from 'node:path';
import { copyMedia, verifyMedia, assertPrivatePath } from './migration-lib.mjs';
const manifest = JSON.parse(await fs.readFile(join(ROOT, 'database/migration-manifest.json'), 'utf8'));
const target = process.env.MEDIA_ROOT;
if (!target || !target.startsWith('/') || resolve(target).startsWith(resolve(ROOT) + '/')) throw new Error('Set MEDIA_ROOT to an absolute persistent directory outside the app and public_html, not inside this release.');
await assertPrivatePath(target, ROOT, [process.env.PUBLIC_ROOT]);
// Existing bytes are never overwritten; all original files are retained.
for (const [group, source] of [['uploads', join(ROOT, 'uploads')], ['cdn', join(ROOT, 'public/cdn')]]) {
  const entries = manifest.media.filter(e => e.path.startsWith(group + '/')).map(e => ({ ...e, path: e.path.slice(group.length + 1) }));
  const dest = join(target, group);
  const count = process.argv.includes('--verify') ? await verifyMedia(dest, entries) : await copyMedia(source, dest, entries);
  console.log(`${group}: ${count} files SHA-256 verified${process.argv.includes('--verify') ? '' : '; originals retained'}`);
}
console.log('Set UPLOADS_DIR=' + join(target, 'uploads') + ' and CDN_DIR=' + join(target, 'cdn') + ' in .env, then restart.');
