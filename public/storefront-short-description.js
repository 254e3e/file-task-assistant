// Product page short introduction: long ones show the first lines with a "Read more" toggle.
// Display only — the saved text is never shortened, and short introductions stay as they are.
(function () {
  var LIMIT = 150; // px of text shown before "Read more" (about 6 lines)
  function apply() {
    document.querySelectorAll('.detail-intro.cm-rich-short').forEach(function (box) {
      if (box.dataset.cmShortText === box.textContent && box.dataset.cmShort) return;
      box.dataset.cmShortText = box.textContent;
      var next = box.nextElementSibling;
      if (next && next.classList.contains('cm-short-toggle')) next.remove();
      box.classList.remove('cm-short-clamped');
      if (box.scrollHeight <= LIMIT + 48) { box.dataset.cmShort = 'full'; return; }
      box.dataset.cmShort = 'clamped';
      box.classList.add('cm-short-clamped');
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'cm-short-toggle'; b.textContent = 'Read more'; b.setAttribute('aria-expanded', 'false');
      b.addEventListener('click', function () {
        var open = box.classList.toggle('cm-short-clamped') === false;
        b.textContent = open ? 'Show less' : 'Read more'; b.setAttribute('aria-expanded', String(open));
      });
      box.after(b);
    });
  }
  var pending = false;
  new MutationObserver(function () { if (pending) return; pending = true; requestAnimationFrame(function () { pending = false; apply(); }); }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  apply();
})();
