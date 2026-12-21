// Uses the server or website first, so updates arrive at once, and falls back to the saved copy without it.
// Only the app itself is saved here. Reports, review codes and directory results never are.
const NAME = 'open-knots-app';
const files = ['./', 'styles.css', 'powerpoint.js', 'app.mjs', 'story.mjs', 'atlas.mjs', 'icons.mjs', 'review.mjs', 'table.mjs',
  'project.mjs', 'office.mjs', 'builder.mjs', 'journey.mjs', 'store.mjs', 'model.mjs', 'slides.mjs', 'chart.mjs', 'directory-map.mjs',
  'philippines.mjs', 'reporting-shader.webp', 'instrument-sans.woff2', 'app.webmanifest', 'icon-192.png', 'icon-512.png'];
// The web edition can live in a subfolder, so paths start from wherever this file was registered.
const at = file => new URL(file, self.registration.scope).pathname;
self.addEventListener('install', event => event.waitUntil(caches.open(NAME).then(cache => cache.addAll(files)).then(() => self.skipWaiting())));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  const { pathname } = new URL(event.request.url);
  if (event.request.method !== 'GET') return;
  if (pathname === at('demo.csv')) return event.respondWith(fetch(event.request).catch(() => new Response(null, { status: 204 })));
  if (!files.some(file => at(file) === pathname)) return;
  event.respondWith(fetch(event.request).then(async response => {
    if (response.ok) await (await caches.open(NAME)).put(pathname, response.clone());
    return response;
  }).catch(() => caches.match(pathname)));
});
