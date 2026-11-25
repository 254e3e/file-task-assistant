import { describe, expect, it } from 'vitest';
import { defaultHeroSlider, heroSliderSchema } from './hero-slider';
describe('homepage slider settings',()=>{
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