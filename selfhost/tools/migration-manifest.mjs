import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { inspectData, listMedia, hashFile } from '../backend/tools/migration-lib.mjs';
export async function migrationManifest(app) {
  const data = await inspectData(join(app, 'database/data.sql'));
  const media = [];
  for (const group of ['uploads', 'public/cdn']) {
    for (const path of await listMedia(join(app, group))) {
      const file = join(app, group, path);
      const st = await fs.stat(file);
      media.push({ path: `${group === 'uploads' ? 'uploads' : 'cdn'}/${path}`, bytes: st.size, sha256: await hashFile(file) });
    }
  }
  const manifest = { version: 1, snapshot: 'v60 catalog-only; private business data is not included', data, media };
  await fs.writeFile(join(app, 'database/migration-manifest.json'), JSON.stringify(manifest));
  return manifest;
}
