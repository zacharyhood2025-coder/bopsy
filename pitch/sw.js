// Keeps the whole demo on the iPad so it opens with no Wi-Fi. Filled in by scripts/build-pitch.mjs.
const CACHE = 'bopsy-pitch-a80710ae1b';
const FILES = ["./","art/beer.jpg","art/bowling.jpg","art/burger.jpg","art/cocktail.jpg","art/food.jpg","art/golf.jpg","art/margarita.jpg","art/martini.jpg","art/mimosa.jpg","art/pizza.jpg","art/sushi.jpg","art/taco.jpg","art/whiskey.jpg","art/wine.jpg","art/wings.jpg","buzz.mp3","city.js","fonts/Anton.ttf","fonts/Comfortaa.ttf","fonts/Sora-400.ttf","fonts/Sora-600.ttf","fonts/Sora-700.ttf","icon-180.png","icon-512.png","index.html","manifest.webmanifest","places.js","qrcode.js","roo.png"];
// The ?v skips old copies the website's cache may still hold (it even keeps a "not found" for hours).
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(`${f}?v=${CACHE}`, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys()
  .then((ks) => Promise.all(ks.filter((k) => k.startsWith('bopsy-pitch-') && k !== CACHE).map((k) => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true })).then((hit) => hit || fetch(e.request)));
});
