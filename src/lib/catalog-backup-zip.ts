// Browser-only ZIP work. Imported dynamically from the admin page so the server bundle never loads it.
// Images stream through one at a time and the ZIP is read by its index, so thousands of images never sit in memory together.
import { BlobReader, BlobWriter, TextReader, TextWriter, Uint8ArrayReader, Uint8ArrayWriter, ZipReader, ZipWriter, configure, type Entry } from '@zip.js/zip.js';
import { BACKUP_FORMAT, BACKUP_VERSION, ZIP_REF, backupFilesSchema, categoryReference, collectImages, manifestSchema, rewriteImages, sha256, validateBackup, zipImagePath, type BackupCatalog, type ImageEntry, type Manifest } from './catalog-backup';

configure({ useWebWorkers: false });
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const enc = new TextEncoder();
type Progress = (done: number, total: number, label: string) => void;

export type ExportScope = 'products' | 'full';
/** readOriginal returns the private unwatermarked upload so backups never carry (and later re-stack) a watermark. */
export async function exportBackup(full: BackupCatalog, onProgress: Progress, scope: ExportScope = 'products', readOriginal?: (path: string) => Promise<Blob>) {
  // Products only: categories are kept as name/web-address references (no images) so restore can find them again.
  const source: BackupCatalog = scope === 'products' ? { ...full, categories: full.categories.map(categoryReference) } : full;
  const backupId = `${new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)}-${crypto.randomUUID().slice(0, 8)}`;
  const filename = `${scope === 'products' ? 'products-only' : 'product'}-backup-${new Date().toISOString().slice(0, 10)}.zip`;
  // Stream straight to disk where the browser allows it; otherwise build the file in memory.
  let fileHandle: any = null;
  const picker = (window as any).showSaveFilePicker;
  if (typeof picker === 'function') {
    try { fileHandle = await picker({ suggestedName: filename, types: [{ description: 'ZIP backup', accept: { 'application/zip': ['.zip'] } }] }); }
    catch (e) { if ((e as DOMException).name === 'AbortError') return null; }
  }
  const writable = fileHandle ? await fileHandle.createWritable() : null;
  const blobWriter = writable ? null : new BlobWriter('application/zip');
  const zip = new ZipWriter(writable ?? blobWriter!, { bufferedWrite: true });
  const files: Manifest['files'] = {};
  const add = async (path: string, bytes: Uint8Array, level = 6) => { files[path] = { sha256: await sha256(bytes), size: bytes.length }; await zip.add(path, new Uint8ArrayReader(bytes), { level }); };
  const json = (path: string, v: unknown) => add(path, enc.encode(JSON.stringify(v, null, 2)));

  const wanted = collectImages(source);
  const images: ImageEntry[] = [], missing: { url: string; reason: string }[] = [];
  const counters: Record<string, number> = {};
  let total = 0;
  try {
    for (let i = 0; i < wanted.length; i++) {
      const { url, group } = wanted[i]!;
      onProgress(i, wanted.length, `Saving image ${i + 1} of ${wanted.length}`);
      try {
        const upload = /^\/uploads\/([\w-]+\/[\w-]+\.(?:jpe?g|png|webp|gif))$/.exec(url)?.[1];
        let blob: Blob, header = '';
        if (upload && readOriginal) blob = await readOriginal(upload);
        else {
          const res = await fetch(url, { credentials: 'same-origin' });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          blob = await res.blob(); header = res.headers.get('content-type') || '';
        }
        const type = (blob.type || header).split(';')[0]!.trim();
        if (!type.startsWith('image/')) throw new Error('not an image');
        const bytes = new Uint8Array(await blob.arrayBuffer());
        counters[group] = (counters[group] ?? 0) + 1;
        const path = zipImagePath(group, counters[group]!, url, type);
        await add(path, bytes, 0);
        images.push({ path, original: url, sha256: files[path]!.sha256, size: bytes.length, type, group });
        total += bytes.length;
      } catch (e) { missing.push({ url, reason: (e as Error).message || 'could not download' }); }
    }
    onProgress(wanted.length, wanted.length, 'Writing product records');
    const byUrl = new Map(images.map(i => [i.original, i.path]));
    const data = rewriteImages(source, u => byUrl.has(u) ? ZIP_REF + byUrl.get(u) : u);
    const main = data.categories.filter(c => !c['parent_id']).length;
    const summary = { scope, backup_id: backupId, created_at: new Date().toISOString(), main_categories: main, subcategories: data.categories.length - main, products: data.products.length, brands: data.brands.length, variations: 0, images: images.length, image_bytes: total, missing_images: missing };
    await json('categories/categories.json', data.categories);
    await json('products/products.json', data.products);
    await json('products/brands.json', data.brands);
    await json('products/inventory.json', data.inventory);
    await json('products/product-specifications.json', data.products.map(p => ({ product_id: p['id'], specifications: p['specifications'] ?? '' })));
    await json('products/product-metadata.json', data.products.map(p => ({ product_id: p['id'], seo_title: p['seo_title'] ?? '', meta_description: p['meta_description'] ?? '', focus_keyword: p['focus_keyword'] ?? '', image_alt: p['image_alt'] ?? '' })));
    // This store's product form has no variations or separate attribute tables; the files are kept for format compatibility.
    await json('products/product-variations.json', []);
    await json('products/product-attributes.json', []);
    await json('metadata/image-mapping.json', images);
    await json('metadata/schema-version.json', { format: BACKUP_FORMAT, version: BACKUP_VERSION });
    await json('metadata/export-summary.json', summary);
    await json('backup-info.json', { format: BACKUP_FORMAT, version: BACKUP_VERSION, backup_id: backupId, created_at: summary.created_at, scope, source: 'Captain Marine admin', counts: { main_categories: main, subcategories: summary.subcategories, products: summary.products, brands: summary.brands, images: images.length } });
    const manifest: Manifest = { format: BACKUP_FORMAT, version: BACKUP_VERSION, backup_id: backupId, created_at: summary.created_at, files };
    await zip.add('manifest.json', new TextReader(JSON.stringify(manifest, null, 2)));
    await zip.close();
  } catch (e) { if (writable) await writable.abort?.().catch(() => {}); throw e; }
  let size = 0;
  if (blobWriter) {
    const blob = await blobWriter.getData(); size = blob.size;
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
  } else size = (await fileHandle.getFile()).size;
  return { filename: fileHandle?.name ?? filename, size, backupId, images: images.length, missing, products: source.products.length };
}

export type OpenedBackup = { manifest: Manifest; info: Record<string, any>; data: BackupCatalog; images: ImageEntry[]; errors: string[]; warnings: string[]; entries: Map<string, Entry>; reader: ZipReader<Blob>; size: number; name: string };

/** Reads and checks a backup without restoring anything. */
export async function openBackup(file: File): Promise<OpenedBackup> {
  if (!/\.zip$/i.test(file.name)) throw new Error('Choose a .zip backup file.');
  const reader = new ZipReader(new BlobReader(file));
  let list: Entry[];
  try { list = await reader.getEntries(); } catch { throw new Error('This file is not a readable ZIP archive.'); }
  const entries = new Map(list.filter(e => !e.directory).map(e => [e.filename, e]));
  const read = async (path: string) => { const e = entries.get(path); if (!e || e.directory) throw new Error(`Missing file in backup: ${path}`); return e.getData!(new Uint8ArrayWriter()); };
  const errors: string[] = [], warnings: string[] = [];
  let manifest: Manifest;
  try { manifest = manifestSchema.parse(JSON.parse(await entries.get('manifest.json')!.getData!(new TextWriter()))); }
  catch { throw new Error('This ZIP is not a Captain Marine product backup (manifest missing or invalid).'); }
  if (manifest.version > BACKUP_VERSION) throw new Error(`This backup uses a newer format (version ${manifest.version}). Update the website first.`);
  const jsonFile = async <T,>(path: string, schema: { parse: (v: unknown) => T }) => {
    const bytes = await read(path);
    const expected = manifest.files[path];
    if (!expected) errors.push(`${path} is not listed in the manifest.`);
    else if (expected.sha256 !== await sha256(bytes)) errors.push(`${path} is damaged (checksum mismatch).`);
    try { return schema.parse(JSON.parse(new TextDecoder().decode(bytes))); } catch (e) { errors.push(`${path} has invalid content.`); return [] as unknown as T; }
  };
  const info = JSON.parse(new TextDecoder().decode(await read('backup-info.json')));
  const data: BackupCatalog = {
    categories: await jsonFile('categories/categories.json', backupFilesSchema.categories),
    products: await jsonFile('products/products.json', backupFilesSchema.products),
    brands: await jsonFile('products/brands.json', backupFilesSchema.brands),
    inventory: await jsonFile('products/inventory.json', backupFilesSchema.inventory),
  };
  const images = await jsonFile('metadata/image-mapping.json', backupFilesSchema.images) as ImageEntry[];
  for (const i of images) { const e = entries.get(i.path); if (e && e.uncompressedSize !== i.size) errors.push(`Image size does not match: ${i.path}`); }
  const v = validateBackup(data, images, new Set(entries.keys()));
  errors.push(...v.errors); warnings.push(...v.warnings);
  if (v.errorCount > v.errors.length) errors.push(`…and ${v.errorCount - v.errors.length} more problems.`);
  const big = images.filter(i => i.size > MAX_IMAGE_BYTES).length;
  if (big) warnings.push(`${big} image(s) are larger than 10 MB and cannot be restored on this server.`);
  return { manifest, info, data, images, errors, warnings, entries, reader, size: file.size, name: file.name };
}

const toBase64 = (bytes: Uint8Array, type: string) => new Promise<string>((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(String(r.result).split(',')[1] ?? ''); r.onerror = () => reject(r.error); r.readAsDataURL(new Blob([bytes as BlobPart], { type })); });

/** Reads one image from the ZIP, checks it against the manifest and returns upload-ready data. */
export async function readBackupImage(b: OpenedBackup, img: ImageEntry) {
  const e = b.entries.get(img.path);
  if (!e) throw new Error('file missing from ZIP');
  if (img.size > MAX_IMAGE_BYTES) throw new Error('larger than 10 MB');
  if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(img.type)) throw new Error(`format ${img.type} is not supported for upload`);
  const bytes = await (e as any).getData(new Uint8ArrayWriter()) as Uint8Array;
  if (await sha256(bytes) !== (b.manifest.files[img.path]?.sha256 ?? img.sha256)) throw new Error('damaged (checksum mismatch)');
  return { type: img.type as 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif', base64: await toBase64(bytes, img.type) };
}
