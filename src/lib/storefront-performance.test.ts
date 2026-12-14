import { describe, expect, it } from 'vitest';
import { escapeHtml, imageSourceSet, uploadedImageSourceSet } from './storefront-performance';
describe('safe public content', () => {
  it('escapes editable contact content instead of executing markup', () => {
    expect(escapeHtml('<img src=x onerror="alert(1)">')).toBe('&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
  });
  it('offers smaller CDN variants for known images without rewriting unknown uploads', () => {
    expect(imageSourceSet('/images/p-anchor.jpg')).toContain('320w');
    expect(imageSourceSet('/uploads/new-image.webp')).toBeUndefined();
  });
  it('preloads the same resized catalog candidates used by the gallery, not the full original', () => {
    expect(uploadedImageSourceSet('/uploads/restored-2026-12-01/photo.jpeg')).toBe('/uploads/restored-2026-12-01/photo.jpeg?w=200 200w, /uploads/restored-2026-12-01/photo.jpeg?w=400 400w, /uploads/restored-2026-12-01/photo.jpeg?w=700 700w');
    expect(uploadedImageSourceSet('/uploads/a/b.jpg', 'r2-x')).toBe('/uploads/a/b.jpg?w=200&v=r2-x 200w, /uploads/a/b.jpg?w=400&v=r2-x 400w, /uploads/a/b.jpg?w=700&v=r2-x 700w');
    expect(uploadedImageSourceSet('https://example.com/photo.jpeg')).toBeUndefined();
  });
});