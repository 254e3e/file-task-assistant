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
  return (image && source[image]) || '';
}
