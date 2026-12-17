import { expect, it, vi } from 'vitest';
import { servePage } from '../legacy/serve';

vi.mock('./catalog-store', () => ({
  setting: () => undefined,
  loadCatalog: async () => ({
    categories: [], brands: [], site_settings: [], product_reviews: [],
    products: [{ id: 'p', slug: 'anchor', name: 'Marine Anchor', price: 100, product_type: 'variable', variations: [
      { id: 'v', price: 100, enabled: true, manage_stock: true, stock_qty: 7, attributes: [] },
      { id: 'empty', price: 100, enabled: true, manage_stock: true, stock_qty: 0, attributes: [] },
    ] }],
  }),
}));

it('keeps variation quantities private in the full HTML document as well as public data reads', async () => {
  const response = await servePage('/product/anchor');
  const html = await response.text();
  expect(response.status).toBe(200);
  expect(html).not.toContain('stock_qty');
  expect(html).toContain('"id":"empty"');
  expect(html).toContain('"stock":"out"');
});