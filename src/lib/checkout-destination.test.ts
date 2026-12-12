import { expect, it } from 'vitest';
import { automaticShipping } from '../../public/checkout-destination.js';
it('non-UAE destinations automatically select International', () => {
  expect(automaticShipping('Bangladesh', 'pickup')).toBe('international');
  expect(automaticShipping('United States', 'delivery')).toBe('international');
});
it('UAE preserves local manual choice and replaces invalid International', () => {
  expect(automaticShipping('United Arab Emirates', 'pickup')).toBe('pickup');
  expect(automaticShipping('United Arab Emirates', 'international')).toBe('delivery');
});
