// Captain Marine UAE — self-hosted production server (cPanel Node.js Application Manager startup file).
// Serves: static files (public/), uploaded images, the self-hosted backend API (/sb), and the website (server/).
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, createReadStream } from 'node:fs';
import { join, extname, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Readable } from 'node:stream';
import { gzipSync, brotliCompressSync, constants as zc } from 'node:zlib';

const ROOT = dirname(fileURLToPath(import.meta.url));

// 1) Load .env from this folder (shared loader; also used by the tools).
const { ensureSecrets, envFileFound, ENV_FILE } = await import('./tools/env.mjs');
if (!envFileFound) console.error(`[startup] No .env file found at ${ENV_FILE}. Copy .env.example to .env and fill it in.`);
ensureSecrets();
const required = ['DB_NAME', 'DB_USER', 'DB_PASSWORD', 'SITE_URL'];
const missing = required.filter((k) => !process.env[k]);
if (missing.length) { console.error(`[startup] Missing settings in .env: ${missing.join(', ')}`); }
if (!process.env.UPLOADS_DIR) process.env.UPLOADS_DIR = join(ROOT, 'uploads');
process.env.NODE_ENV = 'production';
process.env.CM_REGISTRATION_FLOW = '1';

// Public website address. cPanel (Passenger/Apache) ends HTTPS before Node.js, so Node only sees plain http.
// The real scheme comes from SITE_URL (your own setting), never from visitor-supplied headers.
const SITE = (() => { try { return new URL(String(process.env.SITE_URL || '').trim()); } catch { return null; } })();
const bareHost = (h) => String(h || '').toLowerCase().replace(/^www\./, '');
const isLocalHost = (h) => /^(localhost|127\.0\.0\.1|\[::1\])$/.test(h);
function publicOrigin(req) {
  const host = String(req.headers.host || '').toLowerCase();
  const hostname = host.replace(/:\d+$/, '');
  if (SITE && bareHost(hostname) === bareHost(SITE.hostname)) {
    // Same-host browser request: its Origin tells us whether the visitor is on https (covers SITE_URL typed with http).
    let scheme = SITE.protocol;
    try { const o = new URL(String(req.headers.origin || '')); if (o.host === host && (o.protocol === 'https:' || o.protocol === 'http:')) scheme = o.protocol; } catch { /* no Origin header */ }
    return `${scheme}//${host}`;
  }
  if (isLocalHost(hostname) || !SITE) return `${req.socket.encrypted ? 'https' : 'http'}://${host || 'localhost'}`;
  return null; // unknown domain: leave the request as-is (same-origin checks will reject it)
}
// www and non-www: send page visits to the exact address in SITE_URL so sign-in and cart stay on one address.
function canonicalRedirect(req) {
  if (!SITE || (req.method !== 'GET' && req.method !== 'HEAD')) return null;
  const hostname = String(req.headers.host || '').toLowerCase().replace(/:\d+$/, '');
  if (hostname === SITE.hostname || bareHost(hostname) !== bareHost(SITE.hostname)) return null;
  return SITE.origin + (req.url || '/');
}

// 2) The website's server code talks to the backend through this internal address (never leaves the process).
const INTERNAL = 'http://selfhost.internal';
process.env.SUPABASE_URL = `${INTERNAL}/sb`;
process.env.SUPABASE_PUBLISHABLE_KEY = 'selfhost-public-key';
process.env.SUPABASE_ANON_KEY = 'selfhost-public-key';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SERVICE_ROLE_KEY || '';

const { handleSb } = await import('./sb/index.js');
// Remembers which visitor triggered the website's own backend calls (for per-visitor sign-in rate limits).
const { AsyncLocalStorage } = await import('node:async_hooks');
const visitor = new AsyncLocalStorage();
const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  if (url.startsWith(INTERNAL + '/')) {
    const req = new Request(input instanceof Request ? input : url, init);
    return handleSb(req, { internal: true, ip: visitor.getStore() || 'internal' });
  }
  return realFetch(input, init);
};

// 3) Website (built TanStack Start server).
const { middleware } = await import('./server/index.mjs');

const PUBLIC = resolve(ROOT, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml', '.mp4': 'video/mp4', '.webmanifest': 'application/manifest+json', '.pdf': 'application/pdf' };

const COMPRESSIBLE = /^(text\/|application\/(json|xml|manifest\+json)|image\/svg\+xml|font\/ttf)/;
const zcache = new Map();
function pickEncoding(ae = '') { return /\bbr\b/.test(ae) ? 'br' : /\bgzip\b/.test(ae) ? 'gzip' : null; }
function compressed(file, st, enc) {
  const key = enc + ':' + file, hit = zcache.get(key);
  if (hit && hit.m === st.mtimeMs) return hit.b;
  const sidecar = file + (enc === 'br' ? '.br' : '.gz');
  if (existsSync(sidecar) && statSync(sidecar).mtimeMs >= st.mtimeMs) {
    const b = readFileSync(sidecar);
    zcache.set(key, { m: st.mtimeMs, b });
    return b;
  }
  const raw = readFileSync(file);
  const b = enc === 'br' ? brotliCompressSync(raw, { params: { [zc.BROTLI_PARAM_QUALITY]: 9 } }) : gzipSync(raw, { level: 9 });
  zcache.set(key, { m: st.mtimeMs, b });
  return b;
}

function serveStatic(req, res, pathname) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return false;
  let decoded;
  try { decoded = decodeURIComponent(pathname); } catch { return false; }
  // CDN files can live outside a release; their public URLs and caching stay unchanged.
  const externalCdn = process.env.CDN_DIR && decoded.startsWith('/cdn/');
  const base = externalCdn ? resolve(process.env.CDN_DIR) : PUBLIC;
  const file = resolve(base, externalCdn ? '.' + decoded.slice('/cdn'.length) : '.' + decoded);
  if (!file.startsWith(base + '/')) return false;
  let st; try { st = statSync(file); } catch { return false; }
  if (!st.isFile()) return false;
  const immutable = decoded.startsWith('/assets/') || decoded.startsWith('/cdn/') || /[?&]v=/.test(req.url);
  const type = TYPES[extname(file).toLowerCase()] || 'application/octet-stream';
  const cache = immutable ? 'public, max-age=31536000, immutable' : 'public, max-age=3600';
  // Text files (scripts, styles, fonts metadata) are compressed once and kept in memory: cPanel proxies do not compress Node responses.
  const enc = st.size > 1024 && COMPRESSIBLE.test(type) ? pickEncoding(req.headers['accept-encoding']) : null;
  if (enc) {
    const body = compressed(file, st, enc);
    res.writeHead(200, { 'content-type': type, 'content-encoding': enc, vary: 'Accept-Encoding', 'content-length': body.length, 'cache-control': cache, 'x-content-type-options': 'nosniff' });
    return res.end(req.method === 'HEAD' ? undefined : body), true;
  }
  res.writeHead(200, { 'content-type': type, 'content-length': st.size, 'cache-control': cache, vary: 'Accept-Encoding', 'x-content-type-options': 'nosniff' });
  if (req.method === 'HEAD') return res.end(), true;
  createReadStream(file).pipe(res);
  return true;
}

async function toWebRequest(req) {
  const url = `${publicOrigin(req) || 'http://' + (req.headers.host || 'localhost')}${req.url}`;
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (v !== undefined) headers.set(k, Array.isArray(v) ? v.join(', ') : v);
  const hasBody = !['GET', 'HEAD'].includes(req.method);
  return new Request(url, { method: req.method, headers, body: hasBody ? Readable.toWeb(req) : undefined, duplex: hasBody ? 'half' : undefined });
}

// Rightmost X-Forwarded-For entry is added by the hosting proxy (earlier entries can be forged by the visitor).
const clientIp = (req) => String(req.headers['x-forwarded-for'] || '').split(',').map((s) => s.trim()).filter(Boolean).pop() || req.socket.remoteAddress || 'unknown';

const server = createServer((req, res) => visitor.run(clientIp(req), () => handle(req, res)));
async function handle(req, res) {
  // Baseline security headers on every response (pages, API, files).
  if (SITE?.protocol === 'https:') res.setHeader('strict-transport-security', 'max-age=31536000; includeSubDomains');
  res.setHeader('x-content-type-options', 'nosniff');
  res.setHeader('x-frame-options', 'SAMEORIGIN');
  res.setHeader('referrer-policy', 'strict-origin-when-cross-origin');
  res.removeHeader('x-powered-by');
  try {
    const redirect = canonicalRedirect(req);
    if (redirect) { res.writeHead(301, { location: redirect }); return res.end(); }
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
    // Existing databases retain the original asset URLs; serve the packaged local copy without rewriting records.
    if (pathname.startsWith('/__l5e/assets-v1/')) {
      if (serveStatic(req, res, '/cdn/' + pathname.slice('/__l5e/assets-v1/'.length))) return;
      res.writeHead(404, { 'content-type': 'text/plain', 'cache-control': 'no-store' });
      return res.end('Image not found');
    }
    if (serveStatic(req, res, pathname)) return;
    // Let the website see the visitor IP the same way it did behind the previous host.
    req.headers['cf-connecting-ip'] = clientIp(req);
    // Give the website its real public address (https://your-domain/...), so its same-site safety checks
    // (checkout, coupons, account) compare the browser's Origin with the correct https address.
    const origin = publicOrigin(req);
    if (origin) req.url = origin + (req.url || '/');
    await middleware(req, res);
  } catch (e) {
    console.error('[server]', e);
    if (!res.headersSent) res.writeHead(500, { 'content-type': 'text/plain' });
    res.end('Server error');
  }
}

// Tell the owner in the cPanel log whether the store database is really connected (wrong/missing .env shows here).
async function checkDatabase() {
  try {
    const { query } = await import('./sb/db.js');
    const rows = await query(null, "SELECT COUNT(*) AS n FROM catalog_items WHERE kind='products'");
    const n = Number(rows?.[0]?.n ?? 0);
    if (n === 0) console.error('[startup] Database connected, but it has NO products. Check DB_NAME in .env (it must be your existing store database).');
    else console.log(`[startup] Database connected: ${n} product records.`);
  } catch (e) { console.error('[startup] DATABASE NOT CONNECTED - check DB_HOST/DB_NAME/DB_USER/DB_PASSWORD in .env:', e?.message || e); }
}

const port = process.env.PORT || 3000;
server.listen(port, () => { console.log(`[startup] Captain Marine UAE running on port ${port}`); checkDatabase(); import('./sb/mail.js').then((m) => m.warmMail()).catch(() => {}); });
