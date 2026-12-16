import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildStyleBundle, bundleStylesheetLinks, BUNDLED_STYLESHEETS } from './storefront-css-bundle';

describe('storefront stylesheet bundle', () => {
  it('is rebuilt whenever a bundled stylesheet changes (node scripts/build-storefront-css.mjs)', () => {
    expect(readFileSync('public/storefront-bundle.css', 'utf8')).toBe(buildStyleBundle(name => readFileSync(`public/${name}`, 'utf8')));
  });
  it('keeps one link at the first add-on position and leaves page-only stylesheets alone', () => {
    const html = '<link rel="stylesheet" href="/assets/styles-BACfLDJE.css" data-precedence="default"/><link rel="stylesheet" href="/storefront-document-refresh.css?v=1"/><link id="cm-home-reserve" rel="stylesheet" href="/storefront-home-reserve.css?v=1"/><link rel="stylesheet" href="/storefront-layout.css?v=1"/><link rel="stylesheet" href="/quote.css?v=1"/><link rel="stylesheet" href="/storefront-motion.css?v=1"/>';
    expect(bundleStylesheetLinks(html, '9')).toBe('<link rel="stylesheet" href="/assets/styles-BACfLDJE.css" data-precedence="default"/><link rel="stylesheet" href="/storefront-bundle.css?v=9"/><link id="cm-home-reserve" rel="stylesheet" href="/storefront-home-reserve.css?v=1"/><link rel="stylesheet" href="/quote.css?v=1"/>');
  });
  it('bundles only stylesheets that exist', () => {
    for (const name of BUNDLED_STYLESHEETS) expect(readFileSync(`public/${name}`, 'utf8').length).toBeGreaterThan(0);
  });
});
