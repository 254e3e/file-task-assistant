import { describe, expect, it } from 'vitest';
import { defaultHomeProducts, reservedTopSliders } from './home-products';

const sections = (over: Partial<(typeof defaultHomeProducts.sections)[number]>) => ({ ...defaultHomeProducts, sections: [{ ...defaultHomeProducts.sections[0]!, ...over }] });

describe('homepage featured slider room', () => {
  it('holds room only when a visible product is featured for a featured-only slider', () => {
    expect(reservedTopSliders(sections({}), [{ featured: false }])).toBe(0);
    expect(reservedTopSliders(sections({}), [{ featured: true, hidden: true }])).toBe(0);
    expect(reservedTopSliders(sections({}), [{ featured: true }])).toBe(1);
  });
  it('ignores disabled, lower and grid sections', () => {
    expect(reservedTopSliders(sections({ enabled: false }), [{ featured: true }])).toBe(0);
    expect(reservedTopSliders(sections({ position: 'lower' }), [{ featured: true }])).toBe(0);
    expect(reservedTopSliders(sections({ layout: 'grid' }), [{ featured: true }])).toBe(0);
  });
  it('holds room for other sources without featured products', () => {
    expect(reservedTopSliders(sections({ source: 'new' }), [])).toBe(1);
  });
});
