// Builds the self-hosted cPanel package from the current project WITHOUT changing the project itself.
// Usage: node selfhost/build.mjs   -> /tmp/cm-selfhost/captain-marine-cpanel/
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync, readdirSync, statSync, symlinkSync, renameSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname, extname } from 'node:path';
import { isolateAdminPreview } from './tools/isolate-admin-preview.mjs';
import { precompressStatic } from './tools/precompress-static.mjs';
import { assertCatalogUploads } from './tools/upload-manifest.mjs';
import { migrationManifest } from './tools/migration-manifest.mjs';

const PROJECT = process.cwd();
const WORK = '/tmp/cm-selfhost';
const COPY = join(WORK, 'build');
const OUT = join(WORK, 'captain-marine-cpanel');
const APP = join(OUT, 'app');
const sh = (cmd, opts = {}) => execSync(cmd, { stdio: 'inherit', ...opts });
// v34-v36 shipped without catalog data, so DB-referenced logos/images (public/cdn) were missing. Refuse such builds.
if (!process.env.DATA_SQL || !existsSync(process.env.DATA_SQL)) throw new Error('[build] DATA_SQL (CATALOG_ONLY=1 export) is required: it lists the catalog images to package');
if (!process.env.UPLOADS_SRC || !existsSync(process.env.UPLOADS_SRC)) throw new Error('[build] UPLOADS_SRC is required: uploaded product pictures must ship with the package');
console.log(`[build] ${assertCatalogUploads(readFileSync(process.env.DATA_SQL, 'utf8'), process.env.UPLOADS_SRC)} catalog upload files verified`);

function patch(file, from, to, { all = false } = {}) {
  const p = join(COPY, file); const s = readFileSync(p, 'utf8');
  if (!s.includes(from)) throw new Error(`patch target not found in ${file}: ${from.slice(0, 80)}`);
  writeFileSync(p, all ? s.split(from).join(to) : s.replace(from, to));
}

// 1) clean copy of the project
rmSync(WORK, { recursive: true, force: true });
mkdirSync(COPY, { recursive: true });
sh(`tar --exclude=./node_modules --exclude=./.git --exclude=./selfhost --exclude=./dist --exclude=./.output --exclude=./.lovable -cf - . | tar -xf - -C ${COPY}`, { cwd: PROJECT });
symlinkSync(join(PROJECT, 'node_modules'), join(COPY, 'node_modules'));

// 2) infrastructure-only patches (design and features untouched)
writeFileSync(join(COPY, 'vite.config.ts'), `import { defineConfig } from "@lovable.dev/vite-tanstack-config";
export default defineConfig({ tanstackStart: { server: { entry: "server" } }, nitro: { preset: "node-middleware" } });
`);
writeFileSync(join(COPY, '.env'), 'VITE_SUPABASE_URL=http://selfhost.internal/sb\nVITE_SUPABASE_PUBLISHABLE_KEY=selfhost-public-key\nVITE_SUPABASE_PROJECT_ID=selfhost\n');
// browser talks to /sb on the same domain; server code uses the internal address
patch('src/integrations/supabase/client.ts', "import.meta.env['VITE_SUPABASE_URL'] || process.env['SUPABASE_URL']", "(typeof window !== 'undefined' ? window.location.origin + '/sb' : process.env['SUPABASE_URL'])");
patch('src/legacy/serve.ts', "window.CaptainMarineCloud=${JSON.stringify({ url: import.meta.env['VITE_SUPABASE_URL'], key: import.meta.env['VITE_SUPABASE_PUBLISHABLE_KEY'] })};", "window.CaptainMarineCloud={url:location.origin+'/sb',key:'selfhost-public-key'};");
// Preview OTP demos are never enabled in the cPanel browser bundle, even if a preview flag is injected.
patch('public/storefront-customer-otp.js', 'const demo = window.CaptainMarineOtpDemo === true;', 'const demo = false;');
patch('public/storefront-customer-otp.js', "const demoCode = String(window.CaptainMarineOtpDemoCode || '');", "const demoCode = '';", { all: true });
// Remove the admin simulation import and module from the cPanel source copy, not merely its visible label.
isolateAdminPreview(COPY);
// Telegram: telegram-notify.ts already uses TELEGRAM_BOT_TOKEN (or the Admin bot token) directly; no patch needed.
// Google sign-in needs the old platform's sign-in broker: hide the button (email + password stays)
writeFileSync(join(COPY, 'public/storefront-checkout.css'), readFileSync(join(COPY, 'public/storefront-checkout.css'), 'utf8') + '\n/* self-hosted: email + password sign-in only */\n.cm-social-login{display:none!important}\n');

// Self-hosted copy: no Lovable services, so the privacy notice and framing policy describe the own server only.
{ const f = join(COPY, 'src/lib/page-content.ts'); const src = readFileSync(f, 'utf8');
  const next = src.replace(/export const privacyDisclosure = \{title:'[^']*',text:'(?:[^'\\]|\\.)*'\};/, "export const privacyDisclosure = {title:'Website data',text:'We use account sign-in to keep customer sessions in your browser. Contact details, addresses, orders, unfinished checkout details and submitted quotation or service requests (including attachments) are stored securely on our own website server for customer support and order processing. Images supplied by administrators are stored with the website. Quotation country flags are loaded from FlagCDN, which receives requests from your browser.\\n\\nWe do not use third-party visitor tracking or advertising cookies.'};");
  if (next === src) throw new Error('privacy notice patch target not found'); writeFileSync(f, next); }
// Self-hosted copy: no editor previews exist, so the admin device gate always applies; no Lovable error telemetry.
patch('src/lib/admin/device-access.server.ts', "function isEditorPreview(request: Request) {", "function isEditorPreview(_request: Request) {\n  return false;\n}\nfunction _unusedEditorPreview(request: Request) {");
writeFileSync(join(COPY, 'src/lib/lovable-error-reporting.ts'), 'export function reportLovableError(_error: unknown, _context: Record<string, unknown> = {}) {}\n');
patch('src/lib/storefront-performance.ts', "frame-ancestors 'self' https://*.lovable.app https://lovable.dev https://*.lovable.dev;", "frame-ancestors 'self';");

// 3) images hosted on the old platform -> local /cdn/ files
const HOST_RE = /(?:https:\/\/[a-z0-9-]+\.lovable\.app)?\/__l5e\/assets-v1\/([0-9a-f-]{36})\/([A-Za-z0-9._%-]+)/g;
const assets = new Map();
const textExt = new Set(['.ts', '.tsx', '.js', '.mjs', '.json', '.css', '.html']);
// Only imported pointers are runtime dependencies; archived unused pointers can refer to retired media.
const usedPointers = new Set();
function pointerImports(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) { pointerImports(p); continue; }
    if (!['.ts', '.tsx', '.js', '.mjs'].includes(extname(name))) continue;
    for (const match of readFileSync(p, 'utf8').matchAll(/(?:from\s*|import\s*\()\s*['"]([^'"]+\.asset\.json)['"]/g)) {
      const spec = match[1];
      usedPointers.add(spec.startsWith('@/') ? join(COPY, 'src', spec.slice(2)) : join(dirname(p), spec));
    }
  }
}
pointerImports(join(COPY, 'src'));
function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) { if (name !== 'node_modules') walk(p); continue; }
    if (!textExt.has(extname(name)) || (name.endsWith('.asset.json') && !usedPointers.has(p))) continue;
    const s = readFileSync(p, 'utf8');
    if (!s.includes('/__l5e/assets-v1/')) continue;
    writeFileSync(p, s.replace(HOST_RE, (m, id, file) => { assets.set(`${id}/${file}`, m.startsWith('http') ? m : 'https://id-preview--4ac382fc-b25e-4b40-b518-f3fab1ca3358.lovable.app' + m); return `/cdn/${id}/${file}`; }));
  }
}
walk(join(COPY, 'src')); walk(join(COPY, 'public'));
// Logos and other admin-selected media are referenced by catalog data, not TS imports.
// Include their exact URLs even when their pointer is not imported by a React module.
if (process.env.DATA_SQL) {
  for (const m of readFileSync(process.env.DATA_SQL, 'utf8').matchAll(HOST_RE)) {
    assets.set(`${m[1]}/${m[2]}`, m[0].startsWith('http') ? m[0] : 'https://id-preview--4ac382fc-b25e-4b40-b518-f3fab1ca3358.lovable.app' + m[0]);
  }
}
console.log(`[build] ${assets.size} hosted images/fonts to download`);

// The archived entry is imported by other chunks too: version every reference together,
// not just its HTML script tag (which would instantiate a second router/cart module).
const oldEntry = 'index-XCDTPWL2.js';
const entryFile = join(COPY, 'public/assets', oldEntry);
const newEntry = 'index-cm-' + createHash('sha256').update(readFileSync(entryFile)).digest('hex').slice(0, 12) + '.js';
function versionEntry(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) { versionEntry(p); continue; }
    if (!textExt.has(extname(name))) continue;
    const s = readFileSync(p, 'utf8');
    if (s.includes(oldEntry)) writeFileSync(p, s.split(oldEntry).join(newEntry));
  }
}
versionEntry(join(COPY, 'src')); versionEntry(join(COPY, 'public'));
renameSync(entryFile, join(COPY, 'public/assets', newEntry));

// 3b) Archived script chunks import each other by file name, and browsers keep them for days. A chunk whose text changed
// under an unchanged name (every chunk that imports the renamed entry does) would be loaded from an old browser copy and
// pull in the previous entry: two routers, or a missing file. So all chunks move together into a folder named after their
// combined content: one update = one new folder, no old copy can mix in, and an unchanged build keeps its address.
const assetsDir = join(COPY, 'public/assets');
const chunkNames = readdirSync(assetsDir).filter((n) => n.endsWith('.js')).sort();
const chunkHash = createHash('sha256');
for (const n of chunkNames) { chunkHash.update(n); chunkHash.update(readFileSync(join(assetsDir, n))); }
const CHUNK_DIR = 'b-' + chunkHash.digest('hex').slice(0, 12);
const chunkRe = new RegExp('assets/(' + [...chunkNames].sort((a, b) => b.length - a.length).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?![\\w.-])', 'g');
function versionChunks(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) { versionChunks(p); continue; }
    if (!textExt.has(extname(name))) continue;
    const s = readFileSync(p, 'utf8');
    const next = s.replace(chunkRe, `assets/${CHUNK_DIR}/$1`);
    if (next !== s) writeFileSync(p, next);
  }
}
versionChunks(join(COPY, 'src')); versionChunks(join(COPY, 'public'));
mkdirSync(join(assetsDir, CHUNK_DIR));
for (const n of chunkNames) renameSync(join(assetsDir, n), join(assetsDir, CHUNK_DIR, n));
console.log(`[build] ${chunkNames.length} archived script chunks versioned under assets/${CHUNK_DIR}`);

// 4) production build (Node.js target)
const env = { ...process.env }; for (const k of ['LOVABLE_SANDBOX', 'DEV_SERVER__PROJECT_PATH', 'VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY', 'VITE_SUPABASE_PROJECT_ID', 'SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY']) delete env[k];
for (const k of Object.keys(env)) if (/SUPABASE|LOVABLE/i.test(k)) delete env[k]; // never bake Cloud addresses or keys into the package
sh('npx vite build', { cwd: COPY, env });

// 5) assemble the deployable app
mkdirSync(APP, { recursive: true });
cpSync(join(COPY, '.output/server'), join(APP, 'server'), { recursive: true });
cpSync(join(COPY, '.output/public'), join(APP, 'public'), { recursive: true });
cpSync(join(PROJECT, 'selfhost/backend/sb'), join(APP, 'sb'), { recursive: true });
cpSync(join(PROJECT, 'selfhost/backend/server.js'), join(APP, 'server.js'));
cpSync(join(PROJECT, 'selfhost/backend/tools'), join(APP, 'tools'), { recursive: true });
for (const f of ['package.json', 'package-lock.json', 'app.cjs', '.env.example', '.htaccess.example']) cpSync(join(PROJECT, 'selfhost/backend', f), join(APP, f));
// Guard: a chunk still importing the pre-rename entry breaks that page (v39 checkout did) — refuse to package it.
(function checkEntry(dir) { for (const n of readdirSync(dir)) { const p = join(dir, n); if (statSync(p).isDirectory()) checkEntry(p); else if (textExt.has(extname(n)) && readFileSync(p, 'utf8').includes(oldEntry)) throw new Error('[build] ' + p + ' still imports ' + oldEntry); } })(join(APP, 'public'));
mkdirSync(join(APP, 'uploads/catalog-images'), { recursive: true });
mkdirSync(join(APP, 'database'), { recursive: true });
cpSync(join(PROJECT, 'selfhost/database/schema.sql'), join(APP, 'database/schema.sql'));
if (process.env.DATA_SQL) cpSync(process.env.DATA_SQL, join(APP, 'database/data.sql'));
// Optional: product pictures already uploaded to the current store (UPLOADS_SRC/<bucket>/<file>) so a fresh install shows them.
if (process.env.UPLOADS_SRC) cpSync(join(process.env.UPLOADS_SRC, 'catalog-images'), join(APP, 'uploads/catalog-images'), { recursive: true });
// Customer avatars and submitted attachments are not catalog media and never belong in a shareable fresh install.
rmSync(join(APP, 'uploads/catalog-images/avatars'), { recursive: true, force: true });
// Server-side caches (listing sizes, live watermark looks) are rebuilt on the host; never ship them.
for (const d of ['.resized', '.wm-live', '.order-mail']) rmSync(join(APP, 'uploads', d), { recursive: true, force: true });
writeFileSync(join(APP, 'uploads/README.txt'), 'Admin-uploaded product images are saved here. Keep this folder when updating the site.\n');

// download hosted media
let n = 0; const failed = [];
for (const [key, url] of assets) {
  const dest = join(APP, 'public/cdn', key);
  mkdirSync(dirname(dest), { recursive: true });
  const localHit = process.env.CDN_SRC ? join(process.env.CDN_SRC, key) : '';
  if (localHit && existsSync(localHit)) { cpSync(localHit, dest); }
  else {
    try { sh(`curl -sSfL --retry 3 -o ${JSON.stringify(dest)} ${JSON.stringify(url)}`, { stdio: 'pipe' }); }
    catch { failed.push(url); }
  }
  if (++n % 100 === 0) console.log(`[build] downloaded ${n}/${assets.size}`);
}
console.log(`[build] downloaded ${n - failed.length} files`);
if (failed.length) throw new Error('[build] FAILED downloads:\n' + failed.join('\n'));
// original file paths (e.g. /assets/dirham.woff) are also served directly from the local copy
const media = JSON.parse(readFileSync(join(COPY, 'src/lib/imported-media.json'), 'utf8'));
for (const [path, url] of Object.entries(media)) {
  const target = join(APP, 'public', path); const source = join(APP, 'public', url);
  if (url.startsWith('/cdn/') && existsSync(source) && !existsSync(target)) { mkdirSync(dirname(target), { recursive: true }); cpSync(source, target); }
}
// Bundled pictures (brand logos, banners) shrink once here: cPanel hosts usually cannot resize them on request.
try { if (process.env.PRESERVE_MEDIA !== '1') sh(`python3 ${JSON.stringify(join(PROJECT, 'selfhost/tools/optimize_media.py'))} ${JSON.stringify(join(APP, 'public/cdn'))}`); }
catch { console.warn('[build] picture optimisation skipped (python3 with Pillow not available)'); }
// LiteSpeed/Apache serve app/public directly on many cPanel hosts and ignore the Node.js cache headers; give them the same rules.
writeFileSync(join(APP, 'public/.htaccess'), [
  '# Captain Marine: browser caching for website files (fingerprinted names change on every update).',
  '<IfModule mod_headers.c>',
  '  <FilesMatch "\\.(js|css)$">',
  '    Header set Cache-Control "public, max-age=86400, stale-while-revalidate=604800"',
  '  </FilesMatch>',
  '  <FilesMatch "\\.(woff2?|ttf|png|jpe?g|webp|gif|svg|ico|mp4)$">',
  '    Header set Cache-Control "public, max-age=2592000, stale-while-revalidate=604800"',
  '  </FilesMatch>',
  '</IfModule>',
  'Options -Indexes', ''].join('\n'));
// The versioned chunk folder never changes content, so browsers may keep it without asking again.
writeFileSync(join(APP, 'public/assets', CHUNK_DIR, '.htaccess'), ['<IfModule mod_headers.c>', '  Header set Cache-Control "public, max-age=31536000, immutable"', '</IfModule>', ''].join('\n'));
if (!existsSync(join(APP, 'public/assets', CHUNK_DIR, newEntry))) throw new Error('[build] versioned chunk folder is missing the entry script');
console.log('[build] app ready at', APP);
console.log(`[build] ${await precompressStatic(join(APP, 'public'))} static files precompressed for first-visit speed`);

const migration = await migrationManifest(APP);
console.log(`[build] migration manifest: ${migration.media.length} media files hashed; ${JSON.stringify(migration.data.tables)}`);

// 5b) safety scan of everything that ships: no secrets, no live backend address, no customer data in data.sql
{
  const SECRET_RE = [/eyJhbGciOi[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/, /sb_secret_[A-Za-z0-9]{10}/, /-----BEGIN [A-Z ]*PRIVATE KEY/, /iyqdohpfmatxqocknbvh/, /sb_publishable_[A-Za-z0-9_]{10}/];
  const hits = []; const lovableHosts = new Map();
  const scan = (dir) => { for (const name of readdirSync(dir)) { const p = join(dir, name); const st = statSync(p);
    if (st.isDirectory()) { if (name !== 'node_modules' && name !== 'uploads' && name !== 'cdn') scan(p); continue; }
    if (!['.js', '.mjs', '.cjs', '.json', '.html', '.css', '.map', '.txt', '.example'].includes(extname(name)) && !name.startsWith('.env')) continue;
    const text = readFileSync(p, 'utf8');
    for (const re of SECRET_RE) if (re.test(text)) hits.push(`${p.slice(APP.length)}: ${re}`);
    for (const m of text.matchAll(/https?:\/\/[a-z0-9.-]*lovable[a-z0-9.-]*\.(?:app|dev|com)/gi)) lovableHosts.set(m[0], (lovableHosts.get(m[0]) ?? 0) + 1);
    if (extname(name) === '.map') hits.push(`${p.slice(APP.length)}: source map shipped`);
  } };
  scan(APP);
  if (process.env.DATA_SQL) { const d = readFileSync(process.env.DATA_SQL, 'utf8'); for (const t of ['auth_users', 'checkout_orders', 'profiles', 'customer_addresses', 'contact_messages', "'private_settings'", "'admin_devices'"]) if (d.includes('INSERT INTO `' + t.replace(/'/g, '') + '`') || (t.startsWith("'") && d.includes(t))) hits.push(`data.sql contains ${t}`); }
  if (hits.length) throw new Error('[build] safety scan failed:\n' + hits.join('\n'));
  const report = ['Safety scan: no keys, passwords, live backend addresses, source maps or customer records found in the package.',
    'Remaining Lovable web addresses inside the compiled code (inactive on your own server; they only switch on inside the Lovable editor):',
    ...[...lovableHosts].map(([h, n]) => `  ${h}  (${n}x)`)].join('\n');
  writeFileSync(join(WORK, 'safety-scan.txt'), report + '\n'); console.log(report);
}

// 6) package extras: database, docs, full source
mkdirSync(join(OUT, 'database/migrations'), { recursive: true });
cpSync(join(PROJECT, 'selfhost/database/schema.sql'), join(OUT, 'database/schema.sql'));
cpSync(join(PROJECT, 'selfhost/database/schema.sql'), join(OUT, 'database/migrations/001_initial.sql'));
// additive update files for an already-installed site (run once in phpMyAdmin; each is safe to repeat)
for (const f of readdirSync(join(PROJECT, 'selfhost/database/migrations'))) cpSync(join(PROJECT, 'selfhost/database/migrations', f), join(OUT, 'database/migrations', f));
if (process.env.DATA_SQL) cpSync(process.env.DATA_SQL, join(OUT, 'database/data.sql'));
for (const f of readdirSync(join(PROJECT, 'selfhost/docs'))) cpSync(join(PROJECT, 'selfhost/docs', f), join(OUT, f));
mkdirSync(join(OUT, 'deployment'), { recursive: true });
for (const f of readdirSync(join(PROJECT, 'selfhost/deployment'))) cpSync(join(PROJECT, 'selfhost/deployment', f), join(OUT, 'deployment', f));
cpSync(join(WORK, 'safety-scan.txt'), join(OUT, 'deployment/safety-scan.txt'));
mkdirSync(join(OUT, 'configuration'), { recursive: true });
cpSync(join(PROJECT, 'selfhost/backend/.env.example'), join(OUT, 'configuration/.env.example'));
mkdirSync(join(OUT, 'source'), { recursive: true });
sh(`tar --exclude=node_modules --exclude=.git --exclude=./.oj-cache --exclude=./.workspace --exclude='*.tsbuildinfo' --exclude=./dist --exclude=./.output --exclude=./.lovable --exclude=./.env --exclude='./selfhost/backend/.env' --exclude=./selfhost/imports -cf - . | tar -xf - -C ${JSON.stringify(join(OUT, 'source'))}`, { cwd: PROJECT });
console.log('[build] package ready at', OUT);

// 7) ZIP: keep app/server/node_modules (the website's bundled add-ons, e.g. tslib) — only the
// top-level app/node_modules is left out, because cPanel's "Run NPM Install" creates it.
const ZIP = join(WORK, 'captain-marine-cpanel.zip');
rmSync(ZIP, { force: true });
sh(`zip -qr ${JSON.stringify(ZIP)} captain-marine-cpanel -x 'captain-marine-cpanel/app/node_modules/*' 'captain-marine-cpanel/app/.env' 'captain-marine-cpanel/app/.runtime-secrets'`, { cwd: WORK });
const entries = execSync(`unzip -Z1 ${JSON.stringify(ZIP)}`, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
if (!entries.includes('captain-marine-cpanel/app/server/node_modules/')) throw new Error('ZIP is missing app/server/node_modules');
console.log('[build] zip ready at', ZIP);
