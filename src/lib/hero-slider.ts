import { z } from 'zod';
import yacht from '@/assets/hero/yacht-premium.webp.asset.json';
import helm from '@/assets/hero/helm-premium.webp.asset.json';

const link = z.string().max(2000).refine(value => value === '' || (/^\/(?!\/)/.test(value) && !/[\\\s]/.test(value)) || /^https:\/\/[^\s\\]+$/i.test(value), 'Use a local page or secure HTTPS link.');
const color = z.string().regex(/^#[0-9a-f]{6}$/i, 'Choose a valid color.');
export const heroSlideSchema = z.object({
  id: z.string().min(1).max(100), enabled: z.boolean(),
  image: link, mobile_image: link.default(''), image_alt: z.string().max(300), image_link: link,
  eyebrow: z.string().max(100), title: z.string().max(200), text: z.string().max(1000),
  text_color: color, eyebrow_color: color,
  button_text: z.string().max(80), button_link: link,
  button_color: color, button_text_color: color,
  overlay: z.number().min(0).max(80),
});
export const heroSliderSchema = z.object({ autoplay: z.boolean(), seconds: z.number().int().min(1).max(60), slides: z.array(heroSlideSchema).max(20) });
export type HeroSlide = z.infer<typeof heroSlideSchema>;
export type HeroSlider = z.infer<typeof heroSliderSchema>;
export const newHeroSlide: HeroSlide = { id:'new', enabled:true, image:'', mobile_image:'', image_alt:'', image_link:'', eyebrow:'', title:'', text:'', text_color:'#ffffff', eyebrow_color:'#ff7900', button_text:'Shop Now', button_link:'/shop', button_color:'#ff7900', button_text_color:'#ffffff', overlay:35 };
export const defaultHeroSlider: HeroSlider = { autoplay:true, seconds:5, slides:[
  { ...newHeroSlide, id:'yacht', image:yacht.url, image_alt:'Motor boat cruising off the Dubai coast', eyebrow:'CAPTAIN MARINE', title:'Marine Equipment & Accessories', text:'Genuine parts and equipment for your next journey.' },
  { ...newHeroSlide, id:'helm', image:helm.url, image_alt:'Boat helm and navigation equipment at a marina', eyebrow:'READY FOR EVERY JOURNEY', title:'Navigation & Onboard Essentials', text:'Equip your boat with trusted marine electronics and accessories.', button_text:'Explore Navigation', button_link:'/category/navigation' },
] };