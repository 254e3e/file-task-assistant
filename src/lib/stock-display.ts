/** Rules for the number shown in the storefront stock badge ("12 In Stock").
 * Only tracked products (an inventory row exists) carry `stock_quantity`; variable products are sold per option, so they show no total. */
export function publicStockQuantity(row: Record<string, unknown>): number | undefined {
  const qty = row['stock_quantity'];
  if (typeof qty !== 'number' || !Number.isFinite(qty) || qty <= 0) return undefined;
  if (row['product_type'] === 'variable' && Array.isArray(row['variations']) && row['variations'].length) return undefined;
  return Math.floor(qty);
}

/** Text inside the existing badge. Zero or a sold-out status is always "Out of Stock" — never "0 In Stock". */
export function stockBadgeLabel(product: { stock?: unknown; stock_quantity?: unknown }): string {
  if (product.stock === 'out') return 'Out of Stock';
  const qty = Number(product.stock_quantity);
  if (Number.isFinite(qty) && qty > 0) return `${Math.floor(qty)} In Stock`;
  return product.stock === 'low' ? 'Low Stock' : 'In Stock';
}
