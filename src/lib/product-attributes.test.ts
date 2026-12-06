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
    expect(attributeLabel(a!)).toBe('Color');
    expect(attributeLabel({ name: 'Engine Power', label: 'Horsepower' })).toBe('Horsepower');
  });
});
