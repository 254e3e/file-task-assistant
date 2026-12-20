// Run after the full initial package has been built. Only a temporary COPY loses bundled media/data.
import { cpSync, rmSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
const full = process.argv[2] || '/tmp/cm-selfhost/captain-marine-cpanel';
const work = '/tmp/cm-lightweight';
if (!existsSync(join(full,'app/database/migration-manifest.json'))) throw new Error('Build a verified full package first.');
rmSync(work,{recursive:true,force:true});mkdirSync(work,{recursive:true});
const out=join(work,'captain-marine-cpanel');cpSync(full,out,{recursive:true});
for (const path of ['app/uploads','app/public/cdn','app/database/data.sql','database/data.sql']) rmSync(join(out,path),{recursive:true,force:true});
writeFileSync(join(out,'LIGHTWEIGHT_UPDATE_ONLY.txt'), 'NOT a first installation. Requires independently verified existing MySQL database and persistent UPLOADS_DIR/CDN_DIR. Keep .env, .runtime-secrets, database and media. Do not import data.sql. See MYSQL_MIGRATION_GUIDE_BN.md.\n');
const zip=join(work,'captain-marine-cpanel-lightweight.zip');
execFileSync('zip',['-qr',zip,'captain-marine-cpanel'],{cwd:work,stdio:'inherit'});
console.log(zip);
