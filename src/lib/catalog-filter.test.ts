import { expect, it } from 'vitest';
import { catalogWildcardMatch } from './catalog-filter';
it('matches literal catalog terms and wildcards without interpreting regex syntax', () => {
  expect(catalogWildcardMatch('Marine Anchor', '%anchor%')).toBe(true);
  expect(catalogWildcardMatch('Marine Anchor', 'anchor%')).toBe(false);
  expect(catalogWildcardMatch('Marine (Anchor)', '%(anchor)%')).toBe(true);
});
it('rejects excessive filters and safely handles overlapping wildcards', () => {
  expect(catalogWildcardMatch('a'.repeat(2000), '%a'.repeat(200) + '%b')).toBe(false);
  expect(catalogWildcardMatch('a', '%'.repeat(513))).toBe(false);
});