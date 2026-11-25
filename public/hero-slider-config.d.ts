type HeroContent = { eyebrow?:string; title?:string; text?:string; button_text?:string; button_link?:string; overlay?:number };
export function hasHeroContent(slide?:HeroContent):boolean;
export function heroOverlay(slide?:HeroContent):number;
export function heroImageLink(slide?:{image_link?:string;button_link?:string}):string;