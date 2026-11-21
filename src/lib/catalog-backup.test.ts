import { describe, expect, it } from 'vitest';
import { categoryReference, collectImages, planRestore, rewriteImages, validateBackup, ZIP_REF, type BackupCatalog } from './catalog-backup';

const backup: BackupCatalog = {
  categories: [{ id: 'cat-a', name: 'Anchors', slug: 'anchors', parent_id: null }, { id: 'sub-a', name: 'Chains', slug: 'chains', parent_id: 'cat-a' }],
  products: [{ id: 'p-1', name: 'Anchor', slug: 'anchor', sku: 'A1', category_id: 'sub-a', image_url: 'zip:images/products/1.jpg', gallery_urls: ['zip:images/gallery/1.jpg'], setup_product_ids: ['p-2'] }, { id: 'p-2', name: 'Rope', slug: 'rope', sku: 'R1', category_id: 'cat-a' }],
  brands: [{ id: 'b-1', name: 'OceanPro' }],
  inventory: [{ product_id: 'p-1', quantity: 5, low_threshold: 1 }],
};
const current = {
  categories: [{ id: 'cat-x', name: 'Anchors', slug: 'anchors', parent_id: null }, { id: 'sub-x', name: 'Chains', slug: 'chains', parent_id: 'cat-x' }, { id: 'cat-old', name: 'Old', slug: 'old', parent_id: null }],
  products: [{ id: 'p-9', name: 'Old anchor', slug: 'old-anchor', sku: 'a1', category_id: 'cat-x' }, { id: 'p-old', name: 'Old item', slug: 'old-item', sku: 'Z', category_id: 'cat-old' }],
  brands: [{ id: 'b-9', name: 'oceanpro' }],
};

describe('product backup restore', () => {
  it('replace keeps backup IDs and removes only catalog records missing from the backup', () => {
    const plan = planRestore(backup, current, 'replace');
    expect(plan.products.map(p => p['id'])).toEqual(['p-1', 'p-2']);
    expect(plan.hide).toEqual({ categories: [], products: ['p-9', 'p-old'], brands: ['b-9'] });
    expect(plan.categories).toEqual([]);
    expect(plan.products.map(p => p['category_id'])).toEqual(['sub-x', 'cat-x']);
  });
  it('add mode skips products whose SKU already exists and never hides anything', () => {
    const plan = planRestore(backup, current, 'add', 'skip');
    expect(plan.skipped).toEqual(['Anchor']);
    expect(plan.products.map(p => p['id'])).toEqual(['p-2']);
    expect(plan.hide.products).toEqual([]);
  });
  it('never creates categories and attaches products to the existing category and subcategory', () => {
    const plan = planRestore(backup, current, 'add', 'copy');
    expect(plan.categories).toEqual([]);
    expect(plan.products.map(p => p['category_id'])).toEqual(['sub-x', 'cat-x']);
  });
  it('restores deleted products with their original IDs into existing categories', () => {
    const plan = planRestore(backup, { ...current, products: [] }, 'add');
    expect(plan.products.map(p => [p['id'], p['category_id']])).toEqual([['p-1', 'sub-x'], ['p-2', 'cat-x']]);
  });
  it('skips a product whose category no longer exists instead of creating it', () => {
    const plan = planRestore(backup, { ...current, categories: [current.categories[0]!], products: [] }, 'add');
    expect(plan.noCategory).toEqual(['Anchor']);
    expect(plan.products.map(p => p['id'])).toEqual(['p-2']);
  });
  it('products-only export keeps category names but no category images', () => {
    expect(categoryReference({ id: 'c', name: 'A', slug: 'a', parent_id: null, image_url: '/x.jpg', icon_url: '/y.png' })).toEqual({ id: 'c', name: 'A', slug: 'a', parent_id: null });
  });
  it('update overwrites the existing product with the same SKU, keeping its ID', () => {
    const plan = planRestore(backup, current, 'add', 'update');
    expect(plan.products.find(p => p['name'] === 'Anchor')?.['id']).toBe('p-9');
    expect(plan.inventory).toEqual([{ product_id: 'p-9', quantity: 5, low_threshold: 1 }]);
  });
  it('copy creates a new product with a new ID, web address and SKU, the same on every retry', () => {
    const a = planRestore(backup, current, 'add', 'copy', 'seed'), b = planRestore(backup, current, 'add', 'copy', 'seed');
    const copy = a.products.find(p => p['name'] === 'Anchor')!;
    expect(copy['id']).not.toBe('p-1'); expect(copy['slug']).toBe('anchor-copy'); expect(copy['sku']).toBe('A1-COPY');
    expect(b.products.find(p => p['name'] === 'Anchor')?.['id']).toBe(copy['id']);
  });
  it('existing brands with the same name are not added again', () => {
    expect(planRestore(backup, current, 'add').brands).toEqual([]);
  });
  it('rejects a backup whose image file is missing or whose product points to a missing category', () => {
    const images = [{ path: 'images/products/1.jpg', original: '/x.jpg', sha256: 'a'.repeat(64), size: 1, type: 'image/jpeg', group: 'products' as const }];
    const broken = { ...backup, products: [...backup.products, { id: 'p-3', name: 'Lost', slug: 'lost', category_id: 'nope' }] };
    const v = validateBackup(broken, images, new Set(['manifest.json']));
    expect(v.errors.some(e => e.includes('Image file missing'))).toBe(true);
    expect(v.errors.some(e => e.includes('missing category'))).toBe(true);
    expect(v.errors.some(e => e.includes('gallery/1.jpg'))).toBe(true);
  });
  it('rewrites image links both ways including gallery images', () => {
    const src: BackupCatalog = { ...backup, products: [{ id: 'p', name: 'X', category_id: 'cat-a', image_url: '/uploads/a.jpg', gallery_urls: ['/uploads/b.jpg'] }] };
    expect(collectImages(src).map(i => i.group)).toEqual(['products', 'gallery']);
    const out = rewriteImages(src, u => ZIP_REF + u);
    expect(out.products[0]?.['gallery_urls']).toEqual(['zip:/uploads/b.jpg']);
    expect(src.products[0]?.['image_url']).toBe('/uploads/a.jpg');
  });
});
