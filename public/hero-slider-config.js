export function hasHeroContent(slide) {
  return Boolean(slide?.eyebrow?.trim() || slide?.title?.trim() || slide?.text?.trim() || (slide?.button_text?.trim() && slide?.button_link?.trim()));
}
export function heroOverlay(slide) {
  return hasHeroContent(slide) ? (slide.overlay ?? 35) : 0;
}
export function heroImageLink(slide) {
  return slide?.image_link || slide?.button_link || '';
}