import { describe, expect, it } from 'vitest';
import { isImageContent } from './image-validation';
describe('catalog image validation', () => {
  it('rejects HTML disguised as an uploaded image', () => {
    expect(isImageContent(new TextEncoder().encode('<script>alert(1)</script>'), 'image/jpeg')).toBe(false);
  });
  it('requires the declared format to match the image signature', () => {
    const jpeg = new Uint8Array([255, 216, 255, 224, 0]);
    expect(isImageContent(jpeg, 'image/jpeg')).toBe(true);
    expect(isImageContent(jpeg, 'image/png')).toBe(false);
  });
});