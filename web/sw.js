// On this computer the running server answers first, so updates arrive at once, with the saved copy as a fallback.
// The web edition opens from the saved copy and refreshes it for the next visit.
const savedFirst = false;
// Only the app itself is saved here. Reports, review codes and directory results never are.
const NAME = 'open-knots-app';
const files = ['./', 'styles.css', 'first.js', 'powerpoint.js', 'app.mjs', 'story.mjs', 'atlas.mjs', 'icons.mjs', 'review.mjs', 'table.mjs', 'history.mjs', 'board.mjs', 'world.mjs',
  'project.mjs', 'office.mjs', 'builder.mjs', 'journey.mjs', 'store.mjs', 'lock.mjs', 'ask.mjs', 'mailbox.mjs', 'learn.mjs','find.mjs', 'proof.mjs', 'renew.mjs', 'usual.mjs', 'decide.mjs', 'private.mjs', 'rooms.mjs', 'church.mjs', 'flock.mjs', 'territory.mjs', 'notes.mjs', 'feedback.mjs', 'reach.mjs', 'places.mjs', 'art.mjs', 'road.mjs', 'home.mjs', 'days.mjs','depth.mjs','threads.mjs', 'layouts.mjs', 'show.mjs', 'comfort.mjs', 'card.mjs', 'account.mjs','recover.mjs', 'model.mjs', 'slides.mjs', 'chart.mjs', 'directory-map.mjs',
  'philippines.mjs', 'instrument-sans.woff2', 'bricolage-grotesque.woff2', 'app.webmanifest', 'icon-192.png', 'icon-512.png'];
// The web edition can live in a subfolder, so paths start from wherever this file was registered.
const at = file => new URL(file, self.registration.scope).pathname;
self.addEventListener('install', event => event.waitUntil(caches.open(NAME).then(cache => cache.addAll(files)).then(() => self.skipWaiting())));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  const { pathname } = new URL(event.request.url);
  if (event.request.method !== 'GET') return;
  if (pathname === at('demo.csv')) return event.respondWith(fetch(event.request).catch(() => new Response(null, { status: 204 })));
  if (!files.some(file => at(file) === pathname)) return;
  const fresh = fetch(event.request).then(async response => {
    if (response.ok) await (await caches.open(NAME)).put(pathname, response.clone());
    return response;
  });
  if (!savedFirst) return event.respondWith(fresh.catch(() => caches.match(pathname)));
  event.waitUntil(fresh.catch(() => {}));
  event.respondWith(caches.match(pathname).then(saved => saved ?? fresh));
});
