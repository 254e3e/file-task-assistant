import { describe, expect, it } from 'vitest';
import { escapeHtml, imageSourceSet } from './storefront-performance';
describe('safe public content', () => {
  it('escapes editable contact content instead of executing markup', () => {
    expect(escapeHtml('<img src=x onerror="alert(1)">')).toBe('&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
  });
  it('offers smaller CDN variants for known images without rewriting unknown uploads', () => {
    expect(imageSourceSet('/images/p-anchor.jpg')).toContain('320w');
    expect(imageSourceSet('/uploads/new-image.webp')).toBeUndefined();
  });
});