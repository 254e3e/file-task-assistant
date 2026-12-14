// Self-hosted file storage (subset of the Storage API). Files live under UPLOADS_DIR/<bucket>/<path>.
import { mkdir, writeFile, readFile, unlink, rm } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { query, nowDb, fromDbTime, ApiError } from './db.js';
import { readSettings, lookKey, renderWatermark, liveCache, logoAvailable } from './live-watermark.js';

const BUCKETS = new Set(['catalog-images', 'form-attachments']);
const MAX_BYTES = Number(process.env.UPLOAD_MAX_BYTES || 10 * 1024 * 1024);
const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const root = () => resolve(process.env.UPLOADS_DIR || join(process.cwd(), 'uploads'));
function safePath(bucket, name) {
  if (!BUCKETS.has(bucket)) throw new ApiError(404, 'NoSuchBucket', 'Bucket not found');
  if (!/^[A-Za-z0-9_\-./]{1,191}$/.test(name) || name.includes('..') || name.startsWith('/')) throw new ApiError(400, 'InvalidKey', 'Invalid key');
  const full = resolve(root(), bucket, name);
  if (!full.startsWith(resolve(root(), bucket) + '/')) throw new ApiError(400, 'InvalidKey', 'Invalid key');
  return full;
}
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const fail = (status, msg) => json(status, { statusCode: String(status), error: msg, message: msg });

// Smaller listing copies (?w=200|400|700 on /uploads). Uses the optional `sharp` add-on when the host
// can load it and caches results on disk; without it the website falls back to the full picture as before.
const RESIZE_WIDTHS = [200, 400, 700, 1200];
const resizedPath = (bucket, name, w) => resolve(root(), '.resized', bucket, `${name}.w${w}.webp`);
let sharpModule;
async function loadSharp() {
  if (process.env.IMAGE_RESIZE === 'off') return null;
  if (sharpModule === undefined) {
    try { const m = (await import('sharp')).default; m.concurrency(1); m.cache(false); sharpModule = m; }
    catch { sharpModule = null; console.warn('[storage] image resizing unavailable (sharp not installed); serving full pictures'); }
  }
  return sharpModule;
}
const resizing = new Map();
async function renderResized(bucket, name, width) {
  const file = safePath(bucket, name), out = resizedPath(bucket, name, width);
  try { return await readFile(out); } catch {}
  const sharp = await loadSharp();
  if (!sharp) return null;
  const key = out;
  if (!resizing.has(key)) resizing.set(key, (async () => {
    const [row] = await query(null, 'SELECT mime FROM storage_objects WHERE bucket=? AND name=?', [bucket, name]);
    if (!row || row.mime === 'image/gif') return null;
    const data = await sharp(await readFile(file), { limitInputPixels: 60e6 }).rotate().resize({ width, withoutEnlargement: true, fit: 'inside' }).webp({ quality: 75 }).toBuffer();
    await mkdir(dirname(out), { recursive: true });
    await writeFile(out, data, { mode: 0o644 });
    return data;
  })().catch(() => null).finally(() => resizing.delete(key)));
  return resizing.get(key);
}
async function dropResized(bucket, name) { for (const w of RESIZE_WIDTHS) await unlink(resizedPath(bucket, name, w)).catch(() => {}); }

// Live watermark (cPanel): `wm/<photo>` is drawn from the untouched original with the CURRENT Admin settings,
// so a saved change shows on the website at once. Stored `wm/` copies stay as the fallback if drawing fails;
// WATERMARK_LIVE=off returns to them entirely.
const live = liveCache(resolve(root(), '.wm-live'));
const UPLOAD_NAME = /^[\w-]+\/[\w-]+\.(jpe?g|png|webp)$/;
let liveOn = null;
export async function liveWatermarkReady() {
  if (liveOn === null) liveOn = process.env.WATERMARK_LIVE !== 'off' && logoAvailable() && !!(await loadSharp());
  // Tells the admin tools that pictures no longer need re-drawing in the browser after a settings change.
  if (liveOn) process.env.CM_LIVE_WATERMARK = '1';
  return liveOn;
}
let look = { at: 0, settings: null, key: '' };
async function currentLook() {
  if (look.settings && Date.now() - look.at < 2000) return look;
  const [row] = await query(null, "SELECT data FROM catalog_items WHERE kind='site_settings' AND id='watermark'", []).catch(() => []);
  let data = row?.data;
  if (typeof data === 'string') { try { data = JSON.parse(data); } catch { data = null; } }
  const settings = readSettings(data?.value);
  const key = lookKey(settings);
  const changed = look.key && look.key !== key;
  look = { at: Date.now(), settings, key };
  if (changed) prewarm(key);
  return look;
}
const drawing = new Map();
async function liveCopy(bucket, wmName, width) {
  const name = wmName.slice(3);
  if (bucket !== 'catalog-images' || !UPLOAD_NAME.test(name) || !(await liveWatermarkReady())) return null;
  const [orig] = await query(null, 'SELECT mime FROM storage_objects WHERE bucket=? AND name=?', [bucket, name]);
  if (!orig || orig.mime === 'image/gif') return null;
  // The admin tools keep a watermark_files row only for photos of products with the watermark ON.
  const [mark] = await query(null, "SELECT data FROM catalog_items WHERE kind='watermark_files' AND id=?", [name]);
  let v = mark?.data;
  if (typeof v === 'string') { try { v = JSON.parse(v); } catch { v = null; } }
  if (!v || !v.version || v.version === 'sz1') return null;
  const { settings, key } = await currentLook();
  const hit = await live.read(key, name, width);
  if (hit) return { data: hit, mime: width ? 'image/webp' : orig.mime };
  const job = `${key}|${name}|${width}`;
  if (!drawing.has(job)) drawing.set(job, (async () => {
    const sharp = await loadSharp();
    const out = await renderWatermark(sharp, await readFile(safePath(bucket, name)), orig.mime, settings, width);
    await live.write(key, name, width, out.data);
    return out;
  })().catch((e) => { console.warn('[storage] live watermark failed for', name, e?.message || e); return null; }).finally(() => drawing.delete(job)));
  return drawing.get(job);
}
// After a settings change, listing-size pictures are drawn one by one in the background so shop pages stay quick.
let warming = '';
function prewarm(key) {
  warming = key;
  void (async () => {
    const rows = await query(null, "SELECT id FROM catalog_items WHERE kind='watermark_files' ORDER BY id", []).catch(() => []);
    for (const r of rows) {
      if (warming !== key) return;
      if (!UPLOAD_NAME.test(String(r.id))) continue;
      await liveCopy('catalog-images', 'wm/' + r.id, 400).catch(() => null);
      await new Promise(ok => setTimeout(ok, 40));
    }
  })();
}

export async function handleStorage(req, path, ctx) {
  const service = ctx.role === 'service';
  let m;
  if ((m = path.match(/^\/render\/image\/(?:authenticated\/|public\/)?([a-z0-9-]+)\/(.+)$/)) && req.method === 'GET') {
    if (!service) return fail(403, 'Unauthorized');
    const width = Number(new URL(req.url).searchParams.get('width'));
    if (!RESIZE_WIDTHS.includes(width)) return fail(400, 'Unsupported size');
    const name = decodeURIComponent(m[2]);
    safePath(m[1], name);
    if (name.startsWith('wm/')) { const l = await liveCopy(m[1], name, width); if (l) return new Response(l.data, { headers: { 'content-type': l.mime } }); }
    const data = await renderResized(m[1], name, width);
    return data ? new Response(data, { headers: { 'content-type': 'image/webp' } }) : fail(404, 'Object not found');
  }
  if ((m = path.match(/^\/object\/list\/([a-z0-9-]+)$/)) && req.method === 'POST') {
    if (!service) return fail(403, 'Unauthorized');
    const b = await req.json().catch(() => ({}));
    const prefix = String(b.prefix || '').replace(/^\/+|\/+$/g, '');
    const lim = Math.min(1000, Number(b.limit || 100)), off = Math.max(0, Number(b.offset || 0));
    const rows = await query(null, 'SELECT name, mime, size, created_at FROM storage_objects WHERE bucket=? AND name LIKE ? ORDER BY name', [m[1], prefix ? `${prefix}/%` : '%']);
    const items = new Map();
    for (const r of rows) {
      const rest = prefix ? r.name.slice(prefix.length + 1) : r.name;
      const slash = rest.indexOf('/');
      if (slash >= 0) { const folder = rest.slice(0, slash); if (!items.has(folder)) items.set(folder, { name: folder, id: null, updated_at: null, created_at: null, last_accessed_at: null, metadata: null }); }
      else items.set(rest, { name: rest, id: r.name, updated_at: fromDbTime(r.created_at), created_at: fromDbTime(r.created_at), last_accessed_at: null, metadata: { size: Number(r.size), mimetype: r.mime } });
    }
    return json(200, [...items.values()].sort((a, b2) => a.name.localeCompare(b2.name)).slice(off, off + lim));
  }
  if ((m = path.match(/^\/object\/(?:authenticated\/|public\/)?([a-z0-9-]+)\/(.+)$/))) {
    const [, bucket, name] = m;
    const file = safePath(bucket, decodeURIComponent(name));
    if (req.method === 'GET' || req.method === 'HEAD') {
      if (!service) return fail(403, 'Unauthorized');
      if (req.method === 'GET' && decodeURIComponent(name).startsWith('wm/')) { const l = await liveCopy(bucket, decodeURIComponent(name), 0); if (l) return new Response(l.data, { headers: { 'content-type': l.mime } }); }
      const [row] = await query(null, 'SELECT mime FROM storage_objects WHERE bucket=? AND name=?', [bucket, decodeURIComponent(name)]);
      if (!row) return fail(404, 'Object not found');
      try { const data = await readFile(file); return new Response(req.method === 'HEAD' ? null : data, { headers: { 'content-type': row.mime } }); }
      catch { return fail(404, 'Object not found'); }
    }
    if (req.method === 'POST' || req.method === 'PUT') {
      if (!service) return fail(403, 'Unauthorized');
      let bytes, mime = (req.headers.get('content-type') || '').split(';')[0].trim();
      if (mime === 'multipart/form-data') {
        const form = await req.formData();
        const f = [...form.values()].find((v) => typeof v === 'object' && v && 'arrayBuffer' in v);
        if (!f) return fail(400, 'No file');
        bytes = Buffer.from(await f.arrayBuffer()); mime = f.type || 'application/octet-stream';
      } else bytes = Buffer.from(await req.arrayBuffer());
      if (bytes.length > MAX_BYTES) return fail(413, 'Payload too large');
      const inquiryTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'];
      if (!ALLOWED.has(mime) && !(bucket === 'form-attachments' && inquiryTypes.includes(mime))) return fail(415, 'Unsupported file type');
      const key = decodeURIComponent(name);
      const exists = (await query(null, 'SELECT 1 FROM storage_objects WHERE bucket=? AND name=?', [bucket, key])).length > 0;
      if (exists && req.method === 'POST' && req.headers.get('x-upsert') !== 'true') return fail(409, 'The resource already exists');
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, bytes, { mode: 0o644 });
      await dropResized(bucket, key);
      if (bucket === 'catalog-images') await live.drop(key, RESIZE_WIDTHS);
      await query(null, 'INSERT INTO storage_objects (bucket, name, mime, size, created_at) VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE mime=VALUES(mime), size=VALUES(size)', [bucket, key, mime, bytes.length, nowDb()]);
      return json(200, { Key: `${bucket}/${key}`, Id: key, path: key, id: key, fullPath: `${bucket}/${key}` });
    }
  }
  if ((m = path.match(/^\/object\/([a-z0-9-]+)$/)) && req.method === 'DELETE') {
    if (!service) return fail(403, 'Unauthorized');
    const b = await req.json().catch(() => ({}));
    const out = [];
    for (const p of Array.isArray(b.prefixes) ? b.prefixes : []) {
      const file = safePath(m[1], String(p));
      const r = await query(null, 'DELETE FROM storage_objects WHERE bucket=? AND name=?', [m[1], String(p)]);
      if (r.affectedRows) { await unlink(file).catch(() => {}); await dropResized(m[1], String(p)); if (m[1] === 'catalog-images') await live.drop(String(p), RESIZE_WIDTHS); out.push({ name: String(p), bucket_id: m[1] }); }
    }
    return json(200, out);
  }
  return fail(404, 'Not found');
}
export { rm };
// Decide once at start-up, so the admin tools know before their first request.
void liveWatermarkReady().catch(() => {});
