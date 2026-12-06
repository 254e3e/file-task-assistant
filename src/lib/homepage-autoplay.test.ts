import { expect, it, vi } from 'vitest';

it('automatically advances both Featured Products and Top Categories with saved timing', async()=>{
  vi.useFakeTimers();
  vi.stubGlobal('matchMedia',()=>({matches:false}));
  Object.defineProperty(document,'hidden',{configurable:true,value:false});
  Object.defineProperty(window,'CaptainMarineCatalog',{configurable:true,value:{settings:{home_products:{product_autoplay:{enabled:true,seconds:3},category_autoplay:{enabled:true,seconds:5}}}}});
  Object.defineProperty(window,'CMSliders',{configurable:true,value:{get:(key:string)=>({enabled:true,seconds:key==='featured_products'?3:5,transition_ms:0,manual:true})}});
  document.body.innerHTML='<section class="featured-slider-section"><div class="featured-track"><div></div></div></section><section class="sub-showcase"><div class="sub-track"><div></div></div></section>';
  const products=document.querySelector('.featured-track'),categories=document.querySelector('.sub-track');
  if(!products||!categories)throw new Error('Missing tracks');
  const productScroll=vi.fn(),categoryScroll=vi.fn();
  for(const [track,scroll] of [[products,productScroll],[categories,categoryScroll]] as const){
    Object.defineProperties(track,{scrollWidth:{value:1000},clientWidth:{value:400},scrollLeft:{value:0},scrollTo:{value:scroll}});
    const child=track.firstElementChild,root=track.parentElement;if(!child||!root)throw new Error('Missing slider items');
    vi.spyOn(child,'getBoundingClientRect').mockReturnValue({width:150} as DOMRect);
    vi.spyOn(root,'getBoundingClientRect').mockReturnValue({top:0,bottom:300} as DOMRect);
  }
  await import('../../public/storefront-autoplay.js');
  await vi.advanceTimersByTimeAsync(3000);
  expect(productScroll).toHaveBeenCalledWith({left:150});
  expect(categoryScroll).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(2000);
  expect(categoryScroll).toHaveBeenCalledWith({left:150});
  delete (window as unknown as Record<string,unknown>)['CMSliders'];
  vi.clearAllTimers();vi.useRealTimers();vi.unstubAllGlobals();vi.restoreAllMocks();document.body.innerHTML='';
});