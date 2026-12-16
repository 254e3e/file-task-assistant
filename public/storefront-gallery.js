/* Product gallery motion on the saved storefront: swipe or drag the main photo, direction-aware slide,
   the chosen thumbnail glides into view, arrow keys work, and thumbnails can be dragged with a mouse.
   Presentation only: it presses the gallery's own previous/next buttons and changes no layout. */
(function () {
  'use strict';
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function layoutOf(node) { return node && node.closest ? node.closest('.gallery-layout') : null; }

  // Keep the chosen thumbnail in view inside its own strip, without moving the page.
  function reveal(layout) {
    var strip = layout && layout.querySelector('.gallery-thumbnails');
    var chosen = strip && strip.querySelector('.gallery-thumb.selected');
    if (!chosen) return;
    var a = strip.getBoundingClientRect(), b = chosen.getBoundingClientRect();
    var left = strip.scrollLeft + (b.left - a.left) - (a.width - b.width) / 2;
    var top = strip.scrollTop + (b.top - a.top) - (a.height - b.height) / 2;
    var move = {};
    if (strip.scrollWidth > strip.clientWidth + 1) move.left = Math.max(0, left);
    if (strip.scrollHeight > strip.clientHeight + 1) move.top = Math.max(0, top);
    if ('left' in move || 'top' in move) { move.behavior = calm ? 'auto' : 'smooth'; strip.scrollTo(move); }
  }
  function afterChange(layout) { requestAnimationFrame(function () { requestAnimationFrame(function () { reveal(layout); }); }); }

  function step(layout, dir) {
    var button = layout.querySelector(dir < 0 ? '.gallery-prev' : '.gallery-next');
    if (!button || button.disabled) return false;
    layout.dataset.cmDir = dir < 0 ? 'prev' : 'next';
    button.click();
    return true;
  }

  // Remember the direction for buttons and thumbnails, so the photo slides in from the matching side.
  document.addEventListener('click', function (event) {
    var layout = layoutOf(event.target);
    if (!layout) return;
    var target = event.target.closest('.gallery-prev, .gallery-next, .gallery-thumb');
    if (!target) return;
    if (target.classList.contains('gallery-thumb')) {
      var thumbs = Array.prototype.slice.call(layout.querySelectorAll('.gallery-thumb'));
      var from = thumbs.findIndex(function (t) { return t.classList.contains('selected'); });
      layout.dataset.cmDir = thumbs.indexOf(target) < from ? 'prev' : 'next';
    } else if (event.isTrusted) {
      layout.dataset.cmDir = target.classList.contains('gallery-prev') ? 'prev' : 'next';
    }
    afterChange(layout);
  }, true);

  document.addEventListener('keydown', function (event) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    var layout = layoutOf(event.target);
    if (!layout || /^(INPUT|TEXTAREA|SELECT|VIDEO)$/.test(event.target.tagName)) return;
    var rtl = getComputedStyle(layout).direction === 'rtl';
    if (step(layout, (event.key === 'ArrowLeft') !== rtl ? -1 : 1)) event.preventDefault();
  });

  // Swipe (touch) or drag (mouse/pen) the main photo: it follows the pointer and changes past a short distance.
  var drag = null, suppressClick = false;
  function photo(media) { return media.querySelector('img.zoomable'); }
  document.addEventListener('pointerdown', function (event) {
    var media = event.target.closest && event.target.closest('.gallery-main .detail-media');
    if (!media || (event.pointerType === 'mouse' && event.button !== 0)) return;
    if (event.target.closest('button, video, a')) return;
    var layout = layoutOf(media);
    if (!layout || !layout.querySelector('.gallery-next')) return;
    drag = { layout: layout, image: photo(media), x: event.clientX, y: event.clientY, dx: 0, locked: null, id: event.pointerId };
  }, { passive: true });
  document.addEventListener('pointermove', function (event) {
    if (!drag || event.pointerId !== drag.id) return;
    var dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (drag.locked === null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) drag.locked = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    if (drag.locked !== 'x') return;
    drag.dx = dx;
    if (drag.image && !calm) {
      drag.image.style.transition = 'none';
      drag.image.style.transform = 'translateX(' + Math.max(-120, Math.min(120, dx * 0.6)) + 'px)';
    }
  }, { passive: true });
  function release(event) {
    if (!drag || (event && event.pointerId !== drag.id)) return;
    var done = drag; drag = null;
    var moved = done.locked === 'x' && Math.abs(done.dx) > 40 && (!event || event.type !== 'pointercancel');
    if (done.locked === 'x' && Math.abs(done.dx) > 8) { suppressClick = true; setTimeout(function () { suppressClick = false; }, 350); }
    var rtl = getComputedStyle(done.layout).direction === 'rtl';
    var changed = moved && step(done.layout, (done.dx > 0) !== rtl ? -1 : 1);
    if (done.image && !changed) {
      done.image.style.transition = calm ? 'none' : 'transform 220ms cubic-bezier(.22,.61,.36,1)';
      done.image.style.transform = '';
    }
    if (changed) afterChange(done.layout);
  }
  document.addEventListener('pointerup', release, { passive: true });
  document.addEventListener('pointercancel', release, { passive: true });
  // A drag must not also open the zoom window.
  document.addEventListener('click', function (event) {
    if (!suppressClick || !event.isTrusted) return;
    if (event.target.closest && event.target.closest('.gallery-main .detail-media') && !event.target.closest('button')) { event.stopPropagation(); event.preventDefault(); suppressClick = false; }
  }, true);

  // Mouse drag on a sideways thumbnail strip (touch already scrolls it natively).
  var strip = null;
  document.addEventListener('pointerdown', function (event) {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    var el = event.target.closest && event.target.closest('.gallery-thumbnails');
    if (!el || el.scrollWidth <= el.clientWidth + 1) return;
    strip = { el: el, x: event.clientX, start: el.scrollLeft, moved: false };
  }, { passive: true });
  document.addEventListener('pointermove', function (event) {
    if (!strip || event.pointerType !== 'mouse') return;
    var dx = event.clientX - strip.x;
    if (!strip.moved && Math.abs(dx) < 6) return;
    strip.moved = true; strip.el.classList.add('cm-dragging');
    strip.el.scrollLeft = strip.start - dx;
  }, { passive: true });
  document.addEventListener('pointerup', function () {
    if (!strip) return;
    var s = strip; strip = null; s.el.classList.remove('cm-dragging');
    if (s.moved) {
      var block = function (e) { e.stopPropagation(); e.preventDefault(); };
      s.el.addEventListener('click', block, { capture: true, once: true });
      setTimeout(function () { s.el.removeEventListener('click', block, true); }, 100);
    }
  }, { passive: true });
})();
