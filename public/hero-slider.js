import { heroImageLink, heroSrcSet, HERO_SIZES, HERO_MOBILE_SIZES, heroBackdrop, heroSlideNear } from './hero-slider-config.js';
export function createHeroSlider(React, Button) {
  const h = React.createElement;
  return function HeroSlider({ config }) {
    const slides = (config?.slides || []).filter(s => s.enabled && s.image);
    const [index, setIndex] = React.useState(0);
    const [displayedIndex, setDisplayedIndex] = React.useState(0);
    const images = React.useRef([]);
    const seen = React.useRef(new Set());
    const [paused, setPaused] = React.useState(false);
    const [reduced, setReduced] = React.useState(false);
    const [visible, setVisible] = React.useState(true);
    const start = React.useRef(null);
    const requested = slides.length ? index % slides.length : 0;
    const requestedImage = slides[requested]?.image;
    React.useEffect(() => {
      const image = images.current[requested];
      if (!image) return;
      let cancelled = false;
      const show = async () => {
        if (!image.complete || !image.naturalWidth) return;
        try { await image.decode(); } catch { /* Some browsers reject decode for an already usable image. */ }
        if (!cancelled && image.naturalWidth) setDisplayedIndex(requested);
      };
      image.addEventListener('load', show);
      show();
      return () => { cancelled = true; image.removeEventListener('load', show); };
    }, [requested, requestedImage]);
    React.useEffect(() => {
      const media = matchMedia('(prefers-reduced-motion: reduce)');
      const update = () => setReduced(media.matches);
      const visibility = () => setVisible(!document.hidden);
      update(); visibility(); media.addEventListener('change', update); document.addEventListener('visibilitychange', visibility);
      return () => { media.removeEventListener('change', update); document.removeEventListener('visibilitychange', visibility); };
    }, []);
    React.useEffect(() => {
      if (!config?.autoplay || paused || reduced || !visible || slides.length < 2 || requested !== displayedIndex % slides.length) return;
      const timer = setTimeout(() => setIndex(i => (i + 1) % slides.length), Math.max(1, Math.min(60, config.seconds || 5)) * 1000);
      return () => clearTimeout(timer);
    }, [index, displayedIndex, paused, reduced, visible, config?.autoplay, config?.seconds, slides.length]);
    if (!slides.length) return null;
    const current = displayedIndex % slides.length, slide = slides[current];
    const next = delta => setIndex((current + delta + slides.length) % slides.length);
    const chevron = direction => h('svg',{width:20,height:20,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.8,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true},h('path',{d:direction==='left'?'M19 12H5m6-6-6 6 6 6':'M5 12h14m-6-6 6 6-6 6'}));
    return h('section', { className:'cm-hero-slider'+(index===0&&displayedIndex===0?' cm-hero-initial':'')+(config?.manual===false?' cm-manual-off':''), style:config?.transition_ms!=null?{'--cm-hero-ms':`${Math.max(0,Math.min(5000,Number(config.transition_ms)||0))}ms`}:undefined, 'aria-label':'Homepage slides', 'aria-roledescription':'carousel',
      onMouseEnter:()=>setPaused(true), onMouseLeave:()=>setPaused(false), onFocus:()=>setPaused(true), onBlur:e=>{if(!e.currentTarget.contains(e.relatedTarget))setPaused(false);},
      onTouchStart:e=>{start.current=e.touches[0]?.clientX;}, onTouchEnd:e=>{const end=e.changedTouches[0]?.clientX;if(start.current!=null&&end!=null&&Math.abs(end-start.current)>45)next(end<start.current?1:-1);start.current=null;},
      },
      h('div',{className:'cm-hero-frame'},
      h('div', {className:'cm-hero-image'}, h('span',{className:'cm-hero-backdrop'+(slide.mobile_image?' has-mobile':''),'aria-hidden':true,style:{backgroundImage:`url(${JSON.stringify(heroBackdrop(slide.image))})`}}), slides.map((s,i)=>{const near=heroSlideNear(i,current,requested,slides.length)||seen.current.has(s.id);if(near)seen.current.add(s.id);return h('picture',{key:s.id},near&&s.mobile_image&&h('source',{media:'(max-width:640px)',srcSet:heroSrcSet(s.mobile_image)||s.mobile_image,sizes:heroSrcSet(s.mobile_image)?HERO_MOBILE_SIZES:undefined}),h('img',{ref:node=>{images.current[i]=node;},src:near?s.image:undefined,srcSet:near&&heroSrcSet(s.image)||undefined,sizes:near&&heroSrcSet(s.image)?HERO_SIZES:undefined,alt:s.image_alt||'',decoding:'async',loading:i===requested?'eager':'lazy',fetchPriority:i===0?'high':'auto',className:(i===current?'is-active':'')+(s.mobile_image?' has-mobile':''), 'aria-hidden':i!==current}));})),
      heroImageLink(slide) && h('a',{className:'cm-hero-image-link',href:heroImageLink(slide),'aria-label':slide.image_alt||'Explore slide'})),
      slides.length>1&&h('div',{className:'cm-hero-controls'},
        h(Button,{variant:'outline',size:'icon',className:'cm-hero-arrow prev',title:'Previous slide','aria-label':'Previous slide',onClick:()=>next(-1)},chevron('left')),
        h(Button,{variant:'outline',size:'icon',className:'cm-hero-arrow next',title:'Next slide','aria-label':'Next slide',onClick:()=>next(1)},chevron('right'))),
      slides.length>1&&h('div',{className:'cm-hero-dots'},slides.map((s,i)=>h(Button,{key:s.id,variant:'ghost',size:'icon',title:`Slide ${i+1}`,'aria-label':`Go to slide ${i+1}`,'aria-pressed':i===current,onClick:()=>setIndex(i)},h('span',null)))));
  };
}