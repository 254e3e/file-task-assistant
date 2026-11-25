import { escapeHtml } from '@/lib/storefront-performance';
import type { HeroSlider } from './hero-slider';
import { heroImageLink } from '../../public/hero-slider-config.js';
export function heroSliderMarkup(config:HeroSlider){
  const slide=config.slides.find(s=>s.enabled&&s.image);if(!slide)return '';
  const e=escapeHtml;
  const destination=heroImageLink(slide);
  return `<section class="cm-hero-slider" aria-label="Homepage slides" aria-roledescription="carousel"><div class="cm-hero-frame"><div class="cm-hero-image"><img class="is-active" src="${e(slide.image)}" alt="${e(slide.image_alt)}" width="1536" height="1024" fetchpriority="high"/></div>${destination?`<a class="cm-hero-image-link" href="${e(destination)}" aria-label="${e(slide.image_alt||'Explore slide')}"></a>`:''}</div>${config.slides.filter(s=>s.enabled&&s.image).length>1?'<div class="cm-hero-dots" aria-hidden="true"></div>':''}</section>`;
}