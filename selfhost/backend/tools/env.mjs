// Shared settings loader for server.js and every tool: reads ".env" from the app folder (next to server.js).
// A value from .env is used when the same setting is missing or empty in the cPanel environment variables.
// Handles Windows line endings, a Notepad BOM, quotes, and "VALUE   # comment" endings.
import './safe-fetch.mjs'; // must run first: keeps fetch() working on hosts with a memory cap
import { readFileSync, existsSync, writeFileSync, chmodSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const ENV_FILE = join(ROOT, '.env');

export function parseEnv(text) {
  const out = {};
  for (const raw of String(text).replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const m = line.match(/^(?:export\s+)?([A-Za-z0-9_]+)\s*=\s*(.*)$/);
    if (!m) continue;
    let v = m[2].trim();
    if ((v.startsWith('"') && v.lastIndexOf('"') > 0) || (v.startsWith("'") && v.lastIndexOf("'") > 0)) v = v.slice(1, v.lastIndexOf(v[0]));
    else v = v.replace(/\s+#.*$/, '').trim();
    out[m[1].toUpperCase()] = v;
  }
  return out;
}

export const envFileFound = existsSync(ENV_FILE);
if (envFileFound) {
  for (const [k, v] of Object.entries(parseEnv(readFileSync(ENV_FILE, 'utf8')))) {
    if (process.env[k] === undefined || process.env[k] === '') process.env[k] = v;
  }
}

// Internal secrets: if JWT_SECRET / SERVICE_ROLE_KEY are missing or too short, create strong ones once and keep
// them in ".runtime-secrets" (next to .env) so sign-ins keep working after restarts. They never leave the server.
export function ensureSecrets({ quiet = false } = {}) {
  const file = join(ROOT, '.runtime-secrets');
  const saved = existsSync(file) ? parseEnv(readFileSync(file, 'utf8')) : {};
  let changed = false;
  for (const k of ['JWT_SECRET', 'SERVICE_ROLE_KEY']) {
    if (String(process.env[k] || '').length >= 32) continue;
    if (String(saved[k] || '').length >= 32) { process.env[k] = saved[k]; continue; }
    saved[k] = randomBytes(32).toString('hex'); process.env[k] = saved[k]; changed = true;
    if (!quiet) console.warn(`[startup] ${k} was missing or shorter than 32 characters in .env; a secure one was created automatically.`);
  }
  if (changed) {
    try { writeFileSync(file, Object.entries(saved).map(([k, v]) => `${k}=${v}`).join('\n') + '\n'); chmodSync(file, 0o600); }
    catch (e) { console.warn('[startup] Could not save .runtime-secrets (sign-ins will reset on restart):', e.message); }
  }
}

export const dbConfig = () => ({ host: process.env.DB_HOST || 'localhost', port: Number(process.env.DB_PORT || 3306), user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME, socketPath: process.env.DB_SOCKET || undefined, timezone: 'Z' });
