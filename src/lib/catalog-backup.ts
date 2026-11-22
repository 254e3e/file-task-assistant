// Shared product-backup rules used by the admin page and server checks.
// The format keeps stable catalog IDs and stores images inside the ZIP, so a backup never depends on the old domain.
import { z } from 'zod';

export const BACKUP_FORMAT = 'captain-marine-product-backup';
export const BACKUP_VERSION = 1;
export type Row = Record<string, any>;
export type InventoryRow = { product_id: string; quantity: number; low_threshold: number };
export type BackupCatalog = { categories: Row[]; products: Row[]; brands: Row[]; inventory: InventoryRow[] };
export type ImageEntry = { path: string; original: string; sha256: string; size: number; type: string; group: ImageGroup };
export type ImageGroup = 'products' | 'gallery' | 'categories' | 'brands';
export const ZIP_REF = 'zip:';

const imageFields: { kind: 'products' | 'categories' | 'brands'; field: string; group: ImageGroup; list?: boolean }[] = [
  { kind: 'products', field: 'image_url', group: 'products' },
  { kind: 'products', field: 'gallery_urls', group: 'gallery', list: true },
  { kind: 'categories', field: 'image_url', group: 'categories' },
  { kind: 'categories', field: 'icon_url', group: 'categories' },
  { kind: 'brands', field: 'logo_url', group: 'brands' },
];

/** Every unique image a catalog points to, with the backup folder it belongs in. */
export function collectImages(catalog: Pick<BackupCatalog, 'products' | 'categories' | 'brands'>) {
  const out = new Map<string, ImageGroup>();
  for (const f of imageFields) for (const row of catalog[f.kind]) {
    const v = row[f.field];
    for (const url of f.list ? (Array.isArray(v) ? v : []) : [v]) if (typeof url === 'string' && url.trim() && !out.has(url)) out.set(url, f.group);
  }
  return [...out].map(([url, group]) => ({ url, group }));
}

const extOf = (type: string, url: string) => ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/svg+xml': 'svg', 'image/avif': 'avif' } as Record<string, string>)[type] ?? (url.split('?')[0]?.match(/\.([a-z0-9]{2,5})$/i)?.[1]?.toLowerCase() || 'bin');
export function zipImagePath(group: ImageGroup, index: number, url: string, type: string) {
  const base = (url.split('?')[0]?.split('/').pop() ?? 'image').replace(/\.[a-z0-9]+$/i, '').replace(/[^a-z0-9_-]+/gi, '-').slice(0, 60) || 'image';
  return `images/${group}/${String(index).padStart(5, '0')}-${base}.${extOf(type, url)}`;
}

/** Replace image links using a map (original → zip ref on export, zip ref → new link on restore). */
export function rewriteImages(catalog: BackupCatalog, map: (url: string) => string): BackupCatalog {
  const copy: BackupCatalog = { categories: catalog.categories.map(r => ({ ...r })), products: catalog.products.map(r => ({ ...r })), brands: catalog.brands.map(r => ({ ...r })), inventory: catalog.inventory.map(r => ({ ...r })) };
  for (const f of imageFields) for (const row of copy[f.kind]) {
    const v = row[f.field];
    if (f.list) { if (Array.isArray(v)) row[f.field] = v.map(u => typeof u === 'string' ? map(u) : u).filter(u => u !== ''); }
    else if (typeof v === 'string' && v) row[f.field] = map(v);
  }
  return copy;
}

const idSchema = z.string().min(1).max(200);
export const manifestSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  version: z.number().int().min(1),
  backup_id: z.string().min(8).max(100),
  created_at: z.string(),
  files: z.record(z.string(), z.object({ sha256: z.string().regex(/^[a-f0-9]{64}$/), size: z.number().int().min(0) })),
});
export type Manifest = z.infer<typeof manifestSchema>;
const rowSchema = z.object({ id: idSchema, name: z.string().trim().min(1).max(200) }).passthrough();
export const backupFilesSchema = {
  categories: z.array(rowSchema.extend({ parent_id: idSchema.nullable().optional() })),
  products: z.array(rowSchema.extend({ category_id: idSchema })),
  brands: z.array(rowSchema),
  inventory: z.array(z.object({ product_id: idSchema, quantity: z.number().int(), low_threshold: z.number().int() })),
  images: z.array(z.object({ path: z.string(), original: z.string(), sha256: z.string(), size: z.number(), type: z.string(), group: z.enum(['products', 'gallery', 'categories', 'brands']) })),
};

/** Structural problems that make a backup unsafe to restore. */
export function validateBackup(b: BackupCatalog, images: ImageEntry[], zipPaths: Set<string>) {
  const errors: string[] = [], warnings: string[] = [];
  const catIds = new Set(b.categories.map(c => c['id']));
  const dup = (rows: Row[], label: string) => { const seen = new Set<string>(); for (const r of rows) { if (seen.has(r['id'])) errors.push(`${label} ID "${r['id']}" appears twice.`); seen.add(r['id']); } };
  dup(b.categories, 'Category'); dup(b.products, 'Product'); dup(b.brands, 'Brand');
  for (const c of b.categories) if (c['parent_id'] && !catIds.has(c['parent_id'])) errors.push(`Category "${c['name']}" points to a missing parent.`);
  for (const p of b.products) for (const id of [p['category_id'], ...(p['category_ids'] ?? [])]) if (id && !catIds.has(id)) { errors.push(`Product "${p['name']}" points to a missing category.`); break; }
  const imagePaths = new Set(images.map(i => i.path));
  for (const i of images) if (!zipPaths.has(i.path)) errors.push(`Image file missing from ZIP: ${i.path}`);
  const refs = collectImages(b).filter(x => x.url.startsWith(ZIP_REF));
  for (const r of refs) if (!imagePaths.has(r.url.slice(ZIP_REF.length))) errors.push(`A record uses an image that is not listed: ${r.url}`);
  const external = collectImages(b).filter(x => !x.url.startsWith(ZIP_REF));
  if (external.length) warnings.push(`${external.length} image link(s) were not saved inside this backup and will keep their original link.`);
  return { errors: errors.slice(0, 50), warnings, errorCount: errors.length };
}

export type Mode = 'replace' | 'add';
export type ConflictChoice = 'skip' | 'update' | 'copy';
export type Conflict = { id: string; name: string; reason: string; existing: string };

/** Replacement must not discard current products when a complete restore is impossible. */
export function assertRestoreReady(mode: Mode, missingCategories: string[], failedImages: string[]) {
  if (mode === 'replace' && missingCategories.length) throw new Error('Replace stopped: some products have no matching category. Existing products have not been removed.');
  if (failedImages.length) throw new Error('Some images could not be restored. Retry the same ZIP; product records have not been replaced.');
}

/** Explicit paging keeps stock in large backups beyond the backend's default row limit. */
export async function readBackupInventory(page: (offset: number, limit: number) => Promise<InventoryRow[]>) {
  const rows: InventoryRow[] = [];
  for (let offset = 0; ; offset += 1000) {
    const batch = await page(offset, 1000);
    rows.push(...batch);
    if (batch.length < 1000) return rows;
  }
}

/** Products in the backup that clash with current products by ID, SKU or slug (only matters when adding). */
export function findConflicts(backup: Row[], current: Row[]): Conflict[] {
  const byId = new Map(current.map(p => [String(p['id']), p])), bySku = new Map(current.filter(p => p['sku']).map(p => [String(p['sku']).toLowerCase(), p])), bySlug = new Map(current.filter(p => p['slug']).map(p => [String(p['slug']), p]));
  const out: Conflict[] = [];
  for (const p of backup) {
    const hit = (p['sku'] && bySku.get(String(p['sku']).toLowerCase()) && ['SKU', bySku.get(String(p['sku']).toLowerCase())]) || (p['slug'] && bySlug.get(String(p['slug'])) && ['web address', bySlug.get(String(p['slug']))]) || (byId.get(p['id']) && ['ID', byId.get(p['id'])]);
    if (hit) out.push({ id: p['id'], name: String(p['name']), reason: `Same ${hit[0]}`, existing: String((hit[1] as Row)['name']) });
  }
  return out;
}

/** Deterministic short suffix, so a resumed restore produces the same new IDs as the first attempt. */
export function stableSuffix(seed: string, id: string) { let h = 2166136261; for (const ch of `${seed}|${id}`) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36).padStart(6, '0').slice(-6); }

/**
 * Turns a backup into the exact rows to write.
 * Replace: backup IDs are kept and everything else in the catalog is hidden at the end.
 * Add: categories are matched by web address, nothing existing is touched unless the admin chose "update".
 */
/** Category fields kept in a products-only backup: enough to find the same category again, never its images. */
export const categoryReference = (c: Row): Row => ({ id: c['id'], name: c['name'], slug: c['slug'] ?? null, parent_id: c['parent_id'] ?? null });

/** Maps each backup category to an existing website category: same ID first, then the same web-address path, then the same name path. */
export function matchCategories(backup: Row[], current: Row[]) {
  const path = (c: Row, all: Row[], key: 'slug' | 'name') => { const parts: string[] = []; let x: Row | undefined = c, d = 0; while (x && d++ < 20) { parts.unshift(String(x[key] ?? '').trim().toLowerCase()); const parent: unknown = x['parent_id']; x = parent ? all.find(y => y['id'] === parent) : undefined; } return parts.join('/'); };
  const ids = new Set(current.map(c => c['id']));
  const bySlug = new Map(current.filter(c => c['slug']).map(c => [path(c, current, 'slug'), c['id']]));
  const byName = new Map(current.map(c => [path(c, current, 'name'), c['id']]));
  const out = new Map<string, string>();
  for (const c of backup) {
    const hit = ids.has(c['id']) ? c['id'] : (c['slug'] && bySlug.get(path(c, backup, 'slug'))) || byName.get(path(c, backup, 'name'));
    if (hit) out.set(c['id'], hit);
  }
  return out;
}

/**
 * Turns a backup into the exact rows to write. Categories are never written, changed or hidden:
 * products are attached to the matching existing categories, and products whose category no longer exists are skipped.
 * Replace: backup product IDs are kept and other products are hidden at the end.
 * Add: nothing existing is touched unless the admin chose "update".
 */
export function planRestore(backup: BackupCatalog, current: { categories: Row[]; products: Row[]; brands: Row[] }, mode: Mode, choice: ConflictChoice = 'skip', seed = 'restore') {
  const shortId = (id: string) => stableSuffix(seed, id);
  const catMap = matchCategories(backup.categories, current.categories);
  const skipped: string[] = [], noCategory: string[] = [];
  const usable = backup.products.filter(p => { if (catMap.has(p['category_id'])) return true; noCategory.push(String(p['name'])); return false; });
  const mapCat = (id: string) => catMap.get(id);
  const attach = (p: Row, prodMap?: Map<string, string>) => {
    p['category_id'] = mapCat(p['category_id']);
    if (Array.isArray(p['category_ids'])) p['category_ids'] = [...new Set(p['category_ids'].map(mapCat).filter(Boolean))];
    if (Array.isArray(p['setup_category_ids'])) p['setup_category_ids'] = p['setup_category_ids'].map(mapCat).filter(Boolean);
    if (prodMap && Array.isArray(p['setup_product_ids'])) p['setup_product_ids'] = p['setup_product_ids'].map((id: string) => prodMap.get(id) ?? id);
  };
  if (mode === 'replace') {
    const products = usable.map(p => ({ ...p })); products.forEach(p => attach(p));
    const keepP = new Set(products.map(p => p['id'])), keepB = new Set(backup.brands.map(b => b['id']));
    const hide = { categories: [] as string[], products: current.products.filter(p => !keepP.has(p['id'])).map(p => p['id']), brands: current.brands.filter(b => !keepB.has(b['id'])).map(b => b['id']) };
    return { categories: [] as Row[], products, brands: backup.brands, inventory: backup.inventory.filter(i => keepP.has(i.product_id)), hide, skipped: noCategory, noCategory, conflicts: [] as Conflict[] };
  }
  const curBrand = new Map(current.brands.map(b => [String(b['name']).toLowerCase(), b]));
  const brands = backup.brands.filter(b => !curBrand.has(String(b['name']).toLowerCase())).map(b => current.brands.some(x => x['id'] === b['id']) ? { ...b, id: `${b['id']}-${shortId(b['id'])}` } : b);
  const conflicts = findConflicts(usable, current.products);
  const clash = new Map(conflicts.map(c => [c.id, c]));
  const prodMap = new Map<string, string>();
  const curById = new Map(current.products.map(p => [p['id'], p])), curBySku = new Map(current.products.filter(p => p['sku']).map(p => [String(p['sku']).toLowerCase(), p])), curBySlug = new Map(current.products.map(p => [p['slug'], p]));
  const slugs = new Set(current.products.map(p => p['slug']));
  const products: Row[] = [];
  for (const p of usable) {
    const c = clash.get(p['id']);
    if (c && choice === 'skip') { skipped.push(String(p['name'])); continue; }
    let row = { ...p };
    if (c && choice === 'update') { const ex = (p['sku'] && curBySku.get(String(p['sku']).toLowerCase())) || curBySlug.get(p['slug']) || curById.get(p['id']); if (!ex) throw new Error('Conflicting product could not be found.'); row['id'] = ex['id']; row['slug'] = ex['slug']; }
    else if (c || curById.has(p['id'])) { row['id'] = `${p['id']}-${shortId(p['id'])}`; let s = `${p['slug']}-copy`, n = 2; while (slugs.has(s)) s = `${p['slug']}-copy-${n++}`; row['slug'] = s; if (p['sku']) row['sku'] = `${p['sku']}-COPY`; }
    slugs.add(row['slug']); prodMap.set(p['id'], row['id']); products.push(row);
  }
  for (const p of products) attach(p, prodMap);
  const inventory = backup.inventory.flatMap(i => { const product_id = prodMap.get(i.product_id); return product_id ? [{ ...i, product_id }] : []; });
  return { categories: [] as Row[], products, brands, inventory, hide: { categories: [] as string[], products: [] as string[], brands: [] as string[] }, skipped: [...noCategory, ...skipped], noCategory, conflicts };
}
function depth(c: Row, all: Row[]) { let d = 0, p = c['parent_id']; while (p && d < 20) { d++; p = all.find(x => x['id'] === p)?.['parent_id']; } return d; }

export async function sha256(bytes: Uint8Array | ArrayBuffer) {
  const h = await crypto.subtle.digest('SHA-256', bytes as ArrayBuffer);
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
}
export const formatBytes = (n: number) => n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : n < 1073741824 ? `${(n / 1048576).toFixed(1)} MB` : `${(n / 1073741824).toFixed(2)} GB`;
