import { describe, expect, it } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import { CATALOG_KEY, removeFromCatalog, upsertInCatalog } from './catalog-cache';

const seed = () => { const qc = new QueryClient(); qc.setQueryData(CATALOG_KEY, { categories: [{ id: 'c1' }, { id: 'c2' }], products: [{ id: 'p1', name: 'A', stock_quantity: 3 }], brands: [{ id: 'b1', name: 'X' }], settings: {} }); return qc; };
const get = (qc: QueryClient) => qc.getQueryData<any>(CATALOG_KEY);

describe('admin catalog cache', () => {
  it('deleted items disappear from the list immediately', () => {
    const qc = seed(); removeFromCatalog(qc, 'categories', ['c1']);
    expect(get(qc).categories.map((c: any) => c.id)).toEqual(['c2']);
  });
  it('a saved product keeps fields the server computes and shows the new values', () => {
    const qc = seed(); upsertInCatalog(qc, 'products', { id: 'p1', name: 'B' });
    expect(get(qc).products[0]).toEqual({ id: 'p1', name: 'B', stock_quantity: 3 });
  });
  it('a new brand is added to the list', () => {
    const qc = seed(); upsertInCatalog(qc, 'brands', { id: 'b2', name: 'Y' });
    expect(get(qc).brands).toHaveLength(2);
  });
});
