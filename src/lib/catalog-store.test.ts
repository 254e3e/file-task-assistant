import { describe, expect, it } from 'vitest';
import { mergeCatalog } from './catalog-store';

describe('mergeCatalog', () => {
  it('shows no starter demo products or brands when the store database has none', () => {
    const c = mergeCatalog([]);
    expect(c.products).toHaveLength(0);
    expect(c.brands).toHaveLength(0);
  });
  it('keeps real store products and hides deleted ones', () => {
    const c = mergeCatalog([
      { kind: 'products', id: 'real-1', data: { id: 'real-1', name: 'Real' } },
      { kind: 'products', id: 'p-anchor', data: { id: 'p-anchor', _deleted: true } },
    ]);
    expect(c.products.map((p) => p['id'])).toContain('real-1');
    expect(c.products.some((p) => p['id'] === 'p-anchor')).toBe(false);
  });
});
