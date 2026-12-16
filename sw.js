/* Service worker : fonctionnement hors ligne.
   Stratégie : réponse immédiate depuis le cache, puis mise à jour en arrière-plan.
   Après une modification du site, la nouvelle version s'affiche au 2e chargement.
   Pour forcer une mise à jour complète, change CACHE_VERSION. */
const CACHE_VERSION = 'guitare-v1';
const FILES = [
  './', 'index.html', 'manifest.json', 'css/style.css',
  'js/theory.js', 'js/storage.js', 'js/audio.js', 'js/ui.js', 'js/fretboard.js',
  'js/tab-quiz.js', 'js/ear-training.js', 'js/progressions.js', 'js/manche.js', 'js/lessons.js', 'js/app.js',
  'data/lessons.json', 'data/progressions.json',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    caches.open(CACHE_VERSION).then((cache) =>
      cache.match(e.request, { ignoreSearch: true }).then((cached) => {
        const network = fetch(e.request)
          .then((res) => {
            if (res && res.ok) cache.put(e.request, res.clone());
            return res;
          })
          .catch(() => cached);
        return cached || network;
      })
    )
  );
});
