import { escapeHtml } from '@/lib/storefront-performance';
import type { HeroSlider } from './hero-slider';
import { heroOverlay } from '../../public/hero-slider-config.js';
export function heroSliderMarkup(config:HeroSlider){
  const slide=config.slides.find(s=>s.enabled&&s.image);if(!slide)return '';
  const e=escapeHtml;
  const style=`--hero-text:${slide.text_color};--hero-eyebrow:${slide.eyebrow_color};--hero-button:${slide.button_color};--hero-button-text:${slide.button_text_color};--hero-overlay:${heroOverlay(slide)}%`;
  return `<section class="cm-hero-slider" aria-label="Homepage slides" aria-roledescription="carousel" style="${e(style)}"><div class="cm-hero-image"><img class="is-active" src="${e(slide.image)}" alt="${e(slide.image_alt)}" width="1536" height="1024" fetchpriority="high"/></div>${slide.image_link?`<a class="cm-hero-image-link" href="${e(slide.image_link)}" aria-label="${e(slide.image_alt||slide.title||'Explore slide')}"></a>`:''}<div class="cm-hero-shade"></div><div class="store-container cm-hero-content"><div class="cm-hero-copy">${slide.eyebrow?`<span class="cm-hero-eyebrow">${e(slide.eyebrow)}</span>`:''}${slide.title?`<h1>${e(slide.title)}</h1>`:''}${slide.text?`<p>${e(slide.text)}</p>`:''}${slide.button_text&&slide.button_link?`<a class="cm-hero-cta" href="${e(slide.button_link)}">${e(slide.button_text)} <span aria-hidden="true">→</span></a>`:''}</div></div></section>`;
}