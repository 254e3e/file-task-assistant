// Self-hosted file storage (subset of the Storage API). Files live under UPLOADS_DIR/<bucket>/<path>.
import { mkdir, writeFile, readFile, unlink, rm } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { query, nowDb, fromDbTime, ApiError } from './db.js';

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

export async function handleStorage(req, path, ctx) {
  const service = ctx.role === 'service';
  let m;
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
      if (r.affectedRows) { await unlink(file).catch(() => {}); out.push({ name: String(p), bucket_id: m[1] }); }
    }
    return json(200, out);
  }
  return fail(404, 'Not found');
}
export { rm };
