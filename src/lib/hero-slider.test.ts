import { describe, expect, it } from 'vitest';
import { defaultHeroSlider, heroSliderSchema } from './hero-slider';
import { heroImageLink, heroOverlay } from '../../public/hero-slider-config.js';
describe('homepage slider settings',()=>{
  it('makes the whole image use its destination without losing legacy button destinations',()=>{
    expect(heroImageLink({image_link:'/categories',button_link:'/shop'})).toBe('/categories');
    expect(heroImageLink({image_link:'',button_link:'/shop'})).toBe('/shop');
    expect(heroImageLink({image_link:'',button_link:''})).toBe('');
  });
  it('shows image-only slides without shading regardless of saved overlay',()=>{
    expect(heroOverlay({eyebrow:'',title:'',text:'',button_text:'',button_link:'/shop',overlay:65})).toBe(0);
    expect(heroOverlay({eyebrow:' ',title:' ',text:' ',button_text:' ',overlay:35})).toBe(0);
    expect(heroOverlay({title:'Marine Equipment',overlay:65})).toBe(65);
  });
  it('preserves independent image links, text colors and button colors',()=>{
    const first=defaultHeroSlider.slides[0];if(!first)throw new Error('Missing default slide');
    const slide={...first,image_link:'/categories',button_link:'/shop',text_color:'#123456',button_color:'#abcdef',button_text_color:'#ffffff'};
    expect(heroSliderSchema.parse({...defaultHeroSlider,slides:[slide]}).slides[0]).toEqual(slide);
  });
  it('rejects unsafe image and button destinations',()=>{
    const first=defaultHeroSlider.slides[0];if(!first)throw new Error('Missing default slide');
    for(const key of ['image','image_link','button_link'])expect(heroSliderSchema.safeParse({...defaultHeroSlider,slides:[{...first,[key]:'javascript:alert(1)'}]}).success).toBe(false);
  });
});
import { heroSliderMarkup as phoneMarkup } from './hero-slider-markup';
import { heroSliderSchema as phoneSchema, defaultHeroSlider as phoneDefault } from './hero-slider';
describe('phone hero image', () => {
  it('serves the phone image only on screens up to 640px', () => {
    const cfg = { ...phoneDefault, slides: [{ ...phoneDefault.slides[0]!, mobile_image: '/m.webp' }] };
    expect(phoneMarkup(cfg)).toContain('<source media="(max-width:640px)" srcset="/m.webp"/>');
  });
  it('keeps older saved slides without a phone image valid', () => {
    const { mobile_image: _m, ...old } = phoneDefault.slides[0]!;
    expect(phoneSchema.parse({ ...phoneDefault, slides: [old] }).slides[0]!.mobile_image).toBe('');
  });
});

describe('hero responsive images', () => {
  it('adds the smaller WebP versions so phones do not download the full-size original', async () => {
    const { heroSliderMarkup } = await import('./hero-slider-markup');
    const { defaultHeroSlider } = await import('./hero-slider');
    const first = defaultHeroSlider.slides.find(s => s.enabled && s.image)!;
    const html = heroSliderMarkup(defaultHeroSlider, { [first.image]: '/a-320w.webp 320w, /a-800w.webp 800w' });
    expect(html).toContain('srcset="/a-320w.webp 320w, /a-800w.webp 800w"');
    expect(heroSliderMarkup(defaultHeroSlider)).not.toContain(' srcset=');
  });
});
