// Anti-FOUC: applies the stored theme before first paint.
// Loaded as a classic, synchronous <script src> in <head> (no defer/async/module)
// so it runs before the body renders and works under `script-src 'self'`.
// Keep the key and values in sync with src/scripts/theme.ts.
(function () {
  var d = document.documentElement;
  d.classList.remove('no-js');
  try {
    var t = localStorage.getItem('theme');
    if (t === 'light' || t === 'dark') d.dataset.theme = t;
  } catch (e) {}
})();
