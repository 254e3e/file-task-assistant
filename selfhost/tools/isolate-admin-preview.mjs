// cPanel source preparation: erase development-only recovery implementation entirely.
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
export function isolateAdminPreview(root) {
  const file = join(root, 'src/lib/admin/otp-recovery.functions.ts');
  const source = readFileSync(file, 'utf8');
  const branch = "    if (import.meta.env.DEV) return (await import('./otp-preview.server')).previewAdminRecovery(data);\n";
  if (!source.includes(branch)) throw new Error('Admin preview isolation target missing');
  const production = source.replace(branch, '');
  if (/otp-preview|previewAdminRecovery|246810/.test(production)) throw new Error('Admin preview recovery remains in production');
  writeFileSync(file, production);
  rmSync(join(root, 'src/lib/admin/otp-preview.server.ts'));
}
