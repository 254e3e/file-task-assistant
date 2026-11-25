import { hasHeroContent, heroOverlay } from './hero-slider-config.js';
export function createHeroSlider(React, Button) {
  const h = React.createElement;
  return function HeroSlider({ config }) {
    const slides = (config?.slides || []).filter(s => s.enabled && s.image);
    const [index, setIndex] = React.useState(0);
    const [paused, setPaused] = React.useState(false);
    const [reduced, setReduced] = React.useState(false);
    const [visible, setVisible] = React.useState(true);
    const start = React.useRef(null);
    React.useEffect(() => {
      const media = matchMedia('(prefers-reduced-motion: reduce)');
      const update = () => setReduced(media.matches);
      const visibility = () => setVisible(!document.hidden);
      update(); visibility(); media.addEventListener('change', update); document.addEventListener('visibilitychange', visibility);
      return () => { media.removeEventListener('change', update); document.removeEventListener('visibilitychange', visibility); };
    }, []);
    React.useEffect(() => {
      if (!config?.autoplay || paused || reduced || !visible || slides.length < 2) return;
      const timer = setTimeout(() => setIndex(i => (i + 1) % slides.length), Math.max(1, Math.min(60, config.seconds || 5)) * 1000);
      return () => clearTimeout(timer);
    }, [index, paused, reduced, visible, config?.autoplay, config?.seconds, slides.length]);
    if (!slides.length) return null;
    const current = index % slides.length, slide = slides[current];
    const next = delta => setIndex(i => (i + delta + slides.length) % slides.length);
    const hasContent = hasHeroContent(slide);
    const chevron = direction => h('svg',{width:20,height:20,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:2,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true},h('path',{d:direction==='left'?'m15 18-6-6 6-6':'m9 18 6-6-6-6'}));
    return h('section', { className:'cm-hero-slider', 'aria-label':'Homepage slides', 'aria-roledescription':'carousel',
      onMouseEnter:()=>setPaused(true), onMouseLeave:()=>setPaused(false), onFocus:()=>setPaused(true), onBlur:e=>{if(!e.currentTarget.contains(e.relatedTarget))setPaused(false);},
      onTouchStart:e=>{start.current=e.touches[0]?.clientX;}, onTouchEnd:e=>{const end=e.changedTouches[0]?.clientX;if(start.current!=null&&end!=null&&Math.abs(end-start.current)>45)next(end<start.current?1:-1);start.current=null;},
      style:{'--hero-text':slide.text_color,'--hero-eyebrow':slide.eyebrow_color,'--hero-button':slide.button_color,'--hero-button-text':slide.button_text_color,'--hero-overlay':heroOverlay(slide)+'%'} },
      h('div', {className:'cm-hero-image'}, slides.map((s,i)=>h('img',{key:s.id,src:s.image,alt:s.image_alt||'',width:1536,height:1024,loading:i===0?'eager':'lazy',fetchPriority:i===0?'high':'auto',className:i===current?'is-active':'', 'aria-hidden':i!==current}))),
      slide.image_link && h('a',{className:'cm-hero-image-link',href:slide.image_link,'aria-label':slide.image_alt||slide.title||'Explore slide'}),
      hasContent && h('div',{className:'cm-hero-shade'}),
      hasContent && h('div',{className:'store-container cm-hero-content'},h('div',{className:'cm-hero-copy'},
        slide.eyebrow&&h('span',{className:'cm-hero-eyebrow'},slide.eyebrow),
        slide.title&&h(current===0?'h1':'h2',null,slide.title),slide.text&&h('p',null,slide.text),
        slide.button_text&&slide.button_link&&h(Button,{asChild:true,className:'cm-hero-cta'},h('a',{href:slide.button_link},slide.button_text,h('span',{'aria-hidden':true},'→'))))),
      slides.length>1&&h('div',{className:'cm-hero-controls'},
        h(Button,{variant:'outline',size:'icon',className:'cm-hero-arrow prev sub-arrow',title:'Previous slide','aria-label':'Previous slide',onClick:()=>next(-1)},chevron('left')),
        h('div',{className:'cm-hero-dots'},slides.map((s,i)=>h(Button,{key:s.id,variant:'ghost',size:'icon',title:`Slide ${i+1}`,'aria-label':`Go to slide ${i+1}`,'aria-pressed':i===current,onClick:()=>setIndex(i)},h('span',null)))),
        h(Button,{variant:'outline',size:'icon',className:'cm-hero-arrow next sub-arrow',title:'Next slide','aria-label':'Next slide',onClick:()=>next(1)},chevron('right'))));
  };
}