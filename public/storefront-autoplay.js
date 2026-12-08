import { nextSlidePosition } from './storefront-autoplay-config.js';
const sliderConfig = (key) => window.CMSliders?.get(key) || { enabled: true, seconds: key === 'other_rails' ? 4.5 : 5, transition_ms: 450, manual: true };
// Scroll with the admin-chosen transition time (0 = jump).
function glide(track, left, ms) {
  if (!ms) { track.scrollTo({ left }); return; }
  const from = track.scrollLeft, t0 = performance.now(), snap = track.style.scrollSnapType;
  track.style.scrollSnapType = 'none';
  const step = (now) => { const p = Math.min(1, (now - t0) / ms), e = p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; track.scrollLeft = from + (left - from) * e; if (p < 1) requestAnimationFrame(step); else track.style.scrollSnapType = snap; };
  requestAnimationFrame(step);
}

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
    const key = track.classList.contains('sub-track') ? 'top_categories' : category ? 'home_categories' : 'featured_products';
    const config = () => sliderConfig(key);
    root.classList.toggle('cm-manual-off', config().manual === false);
    const restart = () => { clearTimeout(state.timer); state.timer = setTimeout(advance, config().seconds * 1000); };
    const advance = () => {
      if (!track.isConnected) return;
      const bounds = root.getBoundingClientRect();
      if (config().enabled && !reducedMotion.matches && !document.hidden && !root.matches(':hover') && !state.touching && !root.querySelector(':focus-visible') && bounds.bottom > 0 && bounds.top < innerHeight) {
        const first = track.firstElementChild;
        const step = first ? first.getBoundingClientRect().width + (parseFloat(getComputedStyle(track).columnGap) || 0) : track.clientWidth;
        glide(track, nextSlidePosition(track.scrollLeft, track.scrollWidth - track.clientWidth, step), config().transition_ms);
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
// Every other slider with arrow controls (related products, rails on product/category pages) advances by pressing its own Next arrow.
const rails = new Map();
function scanRails() {
  for (const [root, t] of rails) if (!root.isConnected) { clearInterval(t); rails.delete(root); }
  document.querySelectorAll('.slider-controls').forEach(controls => {
    const root = controls.closest('section') || controls.parentElement?.parentElement;
    if (!root || rails.has(root) || root.querySelector('.featured-track, .home-cats, .sub-track, .cm-hero-slider')) return;
    let touching = false;
    const cfg = sliderConfig(root.dataset.cmSlider || 'other_rails');
    root.classList.toggle('cm-manual-off', cfg.manual === false);
    root.addEventListener('pointerdown', () => { touching = true; });
    window.addEventListener('pointerup', () => { touching = false; });
    rails.set(root, setInterval(() => {
      const buttons = [...controls.querySelectorAll('button')];
      const prev = buttons[0], next = buttons[buttons.length - 1];
      const b = root.getBoundingClientRect();
      if (!cfg.enabled || !next || prev === next || reducedMotion.matches || document.hidden || touching || root.matches(':hover') || root.querySelector(':focus-visible') || b.bottom < 0 || b.top > innerHeight) return;
      if (!next.disabled) next.click();
      else for (let i = 0; i < 60 && prev && !prev.disabled; i++) prev.click();
    }, cfg.seconds * 1000));
  });
}
let pending = false;
new MutationObserver(() => {
  if (pending) return;
  pending = true;
  requestAnimationFrame(() => { pending = false; scan(); scanRails(); });
}).observe(document.body, { childList: true, subtree: true });
scan();
scanRails();
