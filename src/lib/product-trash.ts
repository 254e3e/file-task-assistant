// Pure lifecycle rules; preserve original associations and product fields on restore.
export type TrashProduct = Record<string, any> & { id: string };
export type ProductTrashAction = 'trash' | 'restore' | 'permanent';
export function isProductInTrash(product: Record<string, any>) {
  return Boolean(product['_deleted'] && !product['_permanently_deleted']);
}
export function transitionProduct(product: TrashProduct, action: ProductTrashAction, categories: { id: string }[], at: string): TrashProduct {
  if (product['_permanently_deleted']) throw new Error('This product has been permanently deleted.');
  if (action === 'trash') return { ...product, _deleted: true, _trashed_at: product['_trashed_at'] || at };
  if (!isProductInTrash(product)) throw new Error('Only products in Trash can be restored or permanently deleted.');
  if (action === 'permanent') return { id: product.id, _deleted: true, _permanently_deleted: true };
  const ids = [...new Set([product['category_id'], ...(Array.isArray(product['category_ids']) ? product['category_ids'] : [])].filter(Boolean))];
  if (!ids.length || ids.some(id => !categories.some(c => c.id === id))) throw new Error(`Cannot restore "${product['name']}": its original category or subcategory is no longer available.`);
  const restored = { ...product };
  delete restored['_deleted']; delete restored['_trashed_at'];
  return restored;
}