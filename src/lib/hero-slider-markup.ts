import { escapeHtml } from '@/lib/storefront-performance';
import type { HeroSlider } from './hero-slider';
import { heroImageLink, heroSrcSet, HERO_SIZES } from '../../public/hero-slider-config.js';
export function heroSliderMarkup(config:HeroSlider, srcsets:Record<string,string>={}){
  const slide=config.slides.find(s=>s.enabled&&s.image);if(!slide)return '';
  const e=escapeHtml;
  const destination=heroImageLink(slide);
  const slides=config.slides.filter(s=>s.enabled&&s.image);
  const images=slides.map((s,i)=>`<picture>${s.mobile_image?`<source media="(max-width:640px)" srcset="${e(s.mobile_image)}"/>`:''}<img class="${i===0?'is-active':''}${s.mobile_image?' has-mobile':''}"${i===0?'':' aria-hidden="true"'} src="${e(s.image)}"${heroSrcSet(s.image,srcsets)?` srcset="${e(heroSrcSet(s.image,srcsets))}" sizes="${HERO_SIZES}"`:''} alt="${e(s.image_alt)}" loading="${i===0?'eager':'lazy'}" decoding="async" fetchpriority="${i===0?'high':'auto'}"/></picture>`).join('');
  return `<section class="cm-hero-slider cm-hero-initial" aria-label="Homepage slides" aria-roledescription="carousel"><div class="cm-hero-frame"><div class="cm-hero-image"><span class="cm-hero-backdrop${slide.mobile_image?' has-mobile':''}" aria-hidden="true" style="background-image:url(${e(JSON.stringify(slide.image))})"></span>${images}</div>${destination?`<a class="cm-hero-image-link" href="${e(destination)}" aria-label="${e(slide.image_alt||'Explore slide')}"></a>`:''}</div>${slides.length>1?'<div class="cm-hero-dots" aria-hidden="true"></div>':''}</section>`;
}