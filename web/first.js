// Runs before the first paint, so a dark page never flashes white. comfort.mjs does the rest.
(() => {
  let look = {};
  try { look = JSON.parse(localStorage.getItem('open-knots-comfort')) ?? {}; } catch { /* The page opens in Day. */ }
  const root = document.documentElement;
  root.dataset.theme = look.theme === 'dark' || look.theme === 'device' && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'day';
  root.dataset.family = /^[a-z]+$/.test(look.family) ? look.family : 'ocean';
})();
