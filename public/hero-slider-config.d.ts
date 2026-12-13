type HeroContent = { eyebrow?:string; title?:string; text?:string; button_text?:string; button_link?:string; overlay?:number };
export function hasHeroContent(slide?:HeroContent):boolean;
export function heroOverlay(slide?:HeroContent):number;
export function heroImageLink(slide?:{image_link?:string;button_link?:string}):string;
export const HERO_SIZES:string;
export function heroSrcSet(image?:string, map?:Record<string,string>|null):string;
export const HERO_MOBILE_SIZES:string;
export function heroBackdrop(image:string):string;
export function heroSlideNear(i:number, current:number, requested:number, count:number):boolean;
