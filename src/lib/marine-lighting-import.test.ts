import { describe, expect, it } from 'vitest';
import audit from '../../selfhost/imports/marine-lighting.audit.json';

describe('Marine Lighting imported catalog rules', () => {
  it('sets each product sale price exactly 5% below its source regular price', () => {
    expect(audit.products).toHaveLength(85);
    const stern = audit.products.find(p => p.source_id === 38082);
    expect(stern?.regular_price).toBe(1835);
    expect(stern?.sale_price).toBe(1743.25);
    for (const product of audit.products) {
      expect(product.sale_price).toBe(Math.round(product.regular_price * 95) / 100);
    }
  });

  it('applies the same 5% discount to all 105 source variations', () => {
    const variations = audit.products.flatMap(product => product.variations);
    expect(variations).toHaveLength(105);
    for (const variation of variations) {
      expect(variation.sale_price).toBe(Math.round(variation.regular_price * 95) / 100);
    }
  });

  it('attaches all 85 products only to the 12 existing lighting subcategories', () => {
    const counts: Record<string, number> = {};
    for (const product of audit.products) {
      expect(product.category_ids).toHaveLength(1);
      for (const id of product.category_ids) counts[id] = (counts[id] ?? 0) + 1;
    }
    expect(counts).toEqual({
      'sub-courtesy-accent': 10, 'sub-dome-lights': 5, 'sub-fishing-lights': 1,
      'sub-flashlights': 1, 'sub-flood-work-lights': 10,
      'sub-industrial-commercial-lighting': 1, 'sub-interior-exterior-lights': 15,
      'sub-lighting-accessories-components': 5, 'sub-navigation-safety-lights': 21,
      'sub-searchlights': 2, 'sub-strip-lights': 3, 'sub-underwater-lights': 11,
    });
  });
});