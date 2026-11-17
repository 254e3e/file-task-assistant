// Captain Marine UAE — self-hosted production server (cPanel Node.js Application Manager startup file).
// Serves: static files (public/), uploaded images, the self-hosted backend API (/sb), and the website (server/).
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, createReadStream } from 'node:fs';
import { join, extname, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Readable } from 'node:stream';

const ROOT = dirname(fileURLToPath(import.meta.url));

// 1) Load .env (values already set in the cPanel environment win).
const envFile = join(ROOT, '.env');
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m || line.trim().startsWith('#')) continue;
    let v = m[2];
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    if (process.env[m[1]] === undefined) process.env[m[1]] = v;
  }
}
const required = ['DB_NAME', 'DB_USER', 'DB_PASSWORD', 'JWT_SECRET', 'SERVICE_ROLE_KEY', 'SITE_URL'];
const missing = required.filter((k) => !process.env[k]);
if (missing.length) { console.error(`[startup] Missing settings in .env: ${missing.join(', ')}`); }
if (!process.env.UPLOADS_DIR) process.env.UPLOADS_DIR = join(ROOT, 'uploads');
process.env.NODE_ENV = 'production';

// 2) The website's server code talks to the backend through this internal address (never leaves the process).
const INTERNAL = 'http://selfhost.internal';
process.env.SUPABASE_URL = `${INTERNAL}/sb`;
process.env.SUPABASE_PUBLISHABLE_KEY = 'selfhost-public-key';
process.env.SUPABASE_ANON_KEY = 'selfhost-public-key';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SERVICE_ROLE_KEY || '';

const { handleSb } = await import('./sb/index.js');
const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  if (url.startsWith(INTERNAL + '/')) {
    const req = new Request(input instanceof Request ? input : url, init);
    return handleSb(req, { internal: true, ip: 'internal' });
  }
  return realFetch(input, init);
};

// 3) Website (built TanStack Start server).
const { middleware } = await import('./server/index.mjs');

const PUBLIC = resolve(ROOT, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml', '.mp4': 'video/mp4', '.webmanifest': 'application/manifest+json', '.pdf': 'application/pdf' };

function serveStatic(req, res, pathname) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return false;
  let decoded;
  try { decoded = decodeURIComponent(pathname); } catch { return false; }
  const file = resolve(PUBLIC, '.' + decoded);
  if (!file.startsWith(PUBLIC + '/')) return false;
  let st; try { st = statSync(file); } catch { return false; }
  if (!st.isFile()) return false;
  const immutable = decoded.startsWith('/assets/') || decoded.startsWith('/cdn/') || /[?&]v=/.test(req.url);
  res.writeHead(200, { 'content-type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream', 'content-length': st.size, 'cache-control': immutable ? 'public, max-age=31536000, immutable' : 'public, max-age=3600', 'x-content-type-options': 'nosniff' });
  if (req.method === 'HEAD') return res.end(), true;
  createReadStream(file).pipe(res);
  return true;
}

async function toWebRequest(req) {
  const proto = req.headers['x-forwarded-proto'] || (req.socket.encrypted ? 'https' : 'http');
  const url = `${proto}://${req.headers.host || 'localhost'}${req.url}`;
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (v !== undefined) headers.set(k, Array.isArray(v) ? v.join(', ') : v);
  const hasBody = !['GET', 'HEAD'].includes(req.method);
  return new Request(url, { method: req.method, headers, body: hasBody ? Readable.toWeb(req) : undefined, duplex: hasBody ? 'half' : undefined });
}

// Rightmost X-Forwarded-For entry is added by the hosting proxy (earlier entries can be forged by the visitor).
const clientIp = (req) => String(req.headers['x-forwarded-for'] || '').split(',').map((s) => s.trim()).filter(Boolean).pop() || req.socket.remoteAddress || 'unknown';

const server = createServer(async (req, res) => {
  try {
    const pathname = (req.url || '/').split('?')[0];
    // Catalog reads keep using the website's built-in catalog service (same as before the move).
    if (/^\/sb\/rest\/v1\/(products|categories|brands|site_settings)$/.test(pathname)) {
      req.url = '/local-sb' + req.url.slice(3);
      return await middleware(req, res);
    }
    if (pathname === '/sb' || pathname.startsWith('/sb/')) {
      const response = await handleSb(await toWebRequest(req), { internal: false, ip: clientIp(req) });
      const headers = {}; response.headers.forEach((v, k) => { headers[k] = v; });
      res.writeHead(response.status, headers);
      if (response.body) Readable.fromWeb(response.body).pipe(res); else res.end();
      return;
    }
    if (serveStatic(req, res, pathname)) return;
    // Let the website see the visitor IP the same way it did behind the previous host.
    req.headers['cf-connecting-ip'] = clientIp(req);
    await middleware(req, res);
  } catch (e) {
    console.error('[server]', e);
    if (!res.headersSent) res.writeHead(500, { 'content-type': 'text/plain' });
    res.end('Server error');
  }
});

const port = process.env.PORT || 3000;
server.listen(port, () => console.log(`[startup] Captain Marine UAE running on port ${port}`));
