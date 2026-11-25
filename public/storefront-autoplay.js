import { autoplayConfig, nextSlidePosition } from './storefront-autoplay-config.js';

const tracks = new Map();
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
function scan() {
  for (const [track, state] of tracks) {
    if (!track.isConnected) { clearTimeout(state.timer); state.cleanup(); tracks.delete(track); }
  }
  if (location.pathname !== '/') return;
  document.querySelectorAll('.featured-track, .home-category-slider .home-cats, .sub-showcase .sub-track').forEach(track => {
    if (tracks.has(track)) return;
    const category = track.classList.contains('home-cats') || track.classList.contains('sub-track');
    const root = track.closest(track.classList.contains('sub-track') ? '.sub-showcase' : category ? '.home-category-slider' : '.featured-slider-section');
    if (!root) return;
    const state = { timer: 0, paused: false, touching: false, cleanup: () => {} };
    const config = () => autoplayConfig(window.CaptainMarineCatalog?.settings?.home_products?.[category ? 'category_autoplay' : 'product_autoplay']);
    const restart = () => { clearTimeout(state.timer); state.timer = setTimeout(advance, config().seconds * 1000); };
    const advance = () => {
      if (!track.isConnected) return;
      const bounds = root.getBoundingClientRect();
      if (config().enabled && !reducedMotion.matches && !document.hidden && !root.matches(':hover') && !state.touching && !root.querySelector(':focus-visible') && bounds.bottom > 0 && bounds.top < innerHeight) {
        const first = track.firstElementChild;
        const step = first ? first.getBoundingClientRect().width + (parseFloat(getComputedStyle(track).columnGap) || 0) : track.clientWidth;
        track.scrollTo({ left: nextSlidePosition(track.scrollLeft, track.scrollWidth - track.clientWidth, step), behavior: 'smooth' });
      }
      restart();
    };
    const enter = () => { state.paused = true; };
    const leave = () => { state.paused = false; restart(); };
    const touch = () => { state.touching = true; };
    const release = () => { state.touching = false; restart(); };
    root.addEventListener('mouseenter', enter);
    root.addEventListener('mouseleave', leave);
    root.addEventListener('pointerdown', touch);
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    window.addEventListener('blur', release);
    root.addEventListener('click', restart);
    root.addEventListener('keydown', restart);
    state.cleanup = () => {
      root.removeEventListener('mouseenter', enter); root.removeEventListener('mouseleave', leave);
      root.removeEventListener('pointerdown', touch); window.removeEventListener('pointerup', release);
      window.removeEventListener('blur', release);
      window.removeEventListener('pointercancel', release); root.removeEventListener('click', restart);
      root.removeEventListener('keydown', restart);
    };
    tracks.set(track, state);
    restart();
  });
}
let pending = false;
new MutationObserver(() => {
  if (pending) return;
  pending = true;
  requestAnimationFrame(() => { pending = false; scan(); });
}).observe(document.body, { childList: true, subtree: true });
scan();