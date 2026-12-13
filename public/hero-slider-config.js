export function hasHeroContent(slide) {
  return Boolean(slide?.eyebrow?.trim() || slide?.title?.trim() || slide?.text?.trim() || (slide?.button_text?.trim() && slide?.button_link?.trim()));
}
export function heroOverlay(slide) {
  return hasHeroContent(slide) ? (slide.overlay ?? 35) : 0;
}
export function heroImageLink(slide) {
  return slide?.image_link || slide?.button_link || '';
}// Responsive WebP variants for slide images (set by the server from image_variants).
export const HERO_SIZES = '(max-width:1280px) 100vw, 1240px';
export function heroSrcSet(image, map) {
  const source = map || (typeof window !== 'undefined' ? window.CaptainMarineHeroSrcsets : null) || {};
  if (image && source[image]) return source[image];
  // Uploads without stored copies still get server-resized sizes, so phones never download the full picture.
  return isUpload(image) ? `${image}?w=400 400w, ${image}?w=700 700w, ${image}?w=1200 1200w` : '';
}
const isUpload = (image) => typeof image === 'string' && /^\/uploads\/[\w-]+\/[\w-]+\.(jpe?g|png|webp)$/.test(image);
export const HERO_MOBILE_SIZES = '100vw';
/** Blurred backdrop never needs more than a small copy. */
export function heroBackdrop(image) {
  return isUpload(image) ? `${image}?w=400` : image;
}
/** Only the shown, requested and next slides load; the others wait until they come close. */
export function heroSlideNear(i, current, requested, count) {
  return i === current || i === requested || i === (current + 1) % Math.max(1, count);
}
