import { describe, expect, it } from 'vitest';
import { attributeLabel, globalAttributes, guessColor, splitValues, suggestDisplay } from './product-attributes';

describe('global attributes', () => {
  it('splits comma-separated values into separate values', () => {
    expect(splitValues('Black, White, Silver, Red, Blue')).toEqual(['Black', 'White', 'Silver', 'Red', 'Blue']);
  });
  it('keeps commas inside values when "|" is used as the separator', () => {
    expect(splitValues('1,200 lbs | 2,000 lbs')).toEqual(['1,200 lbs', '2,000 lbs']);
  });
  it('drops blank and repeated values', () => {
    expect(splitValues('50 HP, , 50 hp,100 HP')).toEqual(['50 HP', '100 HP']);
  });
  it('recommends colour swatches for colour attributes and buttons otherwise', () => {
    expect(suggestDisplay('Color')).toBe('swatch');
    expect(suggestDisplay('Hull Colour')).toBe('swatch');
    expect(suggestDisplay('Engine Power')).toBe('buttons');
    expect(suggestDisplay('Size')).toBe('buttons');
  });
  it('guesses swatch colours from colour names', () => {
    expect(guessColor('Navy Blue')).toBe('#1e3a8a');
    expect(guessColor('black')).toBe('#111111');
    expect(guessColor('Sunset')).toBe('');
  });
  it('still reads attributes saved before display names existed', () => {
    const [a] = globalAttributes({ attributes: [{ id: 'attr-1', name: 'Color', display: 'swatch', terms: [{ id: 't1', name: 'Red', color: '#ff0000' }] }] });
    expect(a?.terms).toHaveLength(1);
    if (!a) throw new Error('Expected the saved colour attribute');
    expect(attributeLabel(a)).toBe('Color');
    expect(attributeLabel({ name: 'Engine Power', label: 'Horsepower' })).toBe('Horsepower');
  });
  it('keeps Blue visibly blue', () => {
    expect(guessColor('Blue')).toBe('#2563eb');
  });
  it('distinguishes Warm White from plain White', () => {
    expect(guessColor('Warm White')).toBe('#fff1cc');
    expect(guessColor('Warm White')).not.toBe(guessColor('White'));
  });
  it('preserves an admin-entered six-digit colour code', () => {
    const [a] = globalAttributes({ attributes: [{ id: 'colour', name: 'Color', display: 'swatch', terms: [{ id: 'blue', name: 'Blue', color: '#123ABC' }] }] });
    expect(a?.terms[0]?.color).toBe('#123ABC');
  });
});

import { withProductAttributes } from './product-attributes';
describe('attributes used by products', () => {
  it('show on the Attributes page with their values', () => {
    const list = withProductAttributes([], [{ product_attributes: [{ id: 'om-attr-1', name: 'Length', values: ['10 Inch'] }], variations: [{ attributes: [{ name: 'Length', value: '24 Inch' }] }] }]);
    expect(list).toHaveLength(1);
    expect(list[0]?.terms.map(t => t.name)).toEqual(['10 Inch', '24 Inch']);
  });
});
