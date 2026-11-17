import { expect, it } from 'vitest';
import { csvCell } from './csv-export';
it('neutralizes spreadsheet formulas from customer or product text', () => {
  expect(csvCell('=HYPERLINK("https://example.com")')).toBe('"\'=HYPERLINK(""https://example.com"")"');
  expect(csvCell('\t+123')).toBe('"\'\t+123"');
  expect(csvCell('@SUM(1)')).toBe('"\'@SUM(1)"');
});
it('preserves ordinary names and numeric amounts', () => {
  expect(csvCell('Marine Anchor')).toBe('"Marine Anchor"');
  expect(csvCell(-35)).toBe('"-35"');
});