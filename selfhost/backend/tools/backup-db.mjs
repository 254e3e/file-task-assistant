import { ROOT, dbConfig } from './env.mjs';
import { promises as fs, createWriteStream } from 'node:fs';
import { spawn } from 'node:child_process';
import { pipeline } from 'node:stream/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { hashFile, assertPrivatePath } from './migration-lib.mjs';
const output = process.argv[2];
if (!output || !output.startsWith('/') || resolve(output).startsWith(resolve(ROOT) + '/')) throw new Error('Supply an absolute private backup filename outside the application and public_html.');
await assertPrivatePath(output, ROOT, [process.env.PUBLIC_ROOT]);
const config = dbConfig();
const folder = await fs.mkdtemp(join(tmpdir(), 'cm-dump-'));
const defaults = join(folder, 'client.cnf');
const quote = v => '"' + String(v ?? '').replace(/\\/g,'\\\\').replace(/"/g,'\\"').replace(/\n/g,'\\n').replace(/\r/g,'\\r') + '"';
try {
  await fs.writeFile(defaults, '[client]\n' + Object.entries({ host: config.host, port: config.port, user: config.user, password: config.password, ...(config.socketPath ? { socket: config.socketPath } : {}) }).map(([k,v]) => k + '=' + quote(v)).join('\n') + '\n', { mode: 0o600 });
  // No secrets in command arguments. No shell interpolation; private destination refuses overwriting.
  const child = spawn(process.env.MYSQLDUMP_BIN || 'mysqldump', [`--defaults-extra-file=${defaults}`, '--single-transaction', '--quick', '--hex-blob', '--routines', '--triggers', '--events', config.database], { stdio: ['ignore', 'pipe', 'pipe'] });
  child.stderr.resume(); // SQL/tool output can contain private configuration; report status only
  const ended = new Promise((ok, fail) => { child.once('error', fail); child.once('exit', code => code === 0 ? ok() : fail(new Error('Database dump failed; check permissions and mysqldump availability.'))); });
  await Promise.all([pipeline(child.stdout, createWriteStream(output, { flags: 'wx', mode: 0o600 })), ended]);
  const st = await fs.stat(output);
  if (!st.size) throw new Error('Empty backup; do not migrate.');
  await fs.writeFile(output + '.sha256', await hashFile(output) + '  ' + output.split('/').pop() + '\n', { flag: 'wx', mode: 0o600 });
  console.log('Private database backup written and SHA-256 recorded. Restore into a separate database and verify before migration.');
} finally { await fs.rm(folder, { recursive: true, force: true }); }
