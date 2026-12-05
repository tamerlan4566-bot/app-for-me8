const CACHE_NAME = 'mono-lrc-pwa-v23';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './sw.js',
  './manifest.json',
  './song-catalog.json',
  './icons/app-icon.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith('mono-lrc-pwa-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  const isAppShell = ASSETS.some((asset) => new URL(asset, self.location.href).href === url.href);
  const lyricsDirectory = new URL('./lyrics/', self.location.href).pathname;
  const isRepositoryLyrics = url.pathname.startsWith(lyricsDirectory) && url.pathname.toLowerCase().endsWith('.lrc');
  if (!isAppShell && !isRepositoryLyrics) return;

  event.respondWith((async () => {
    try {
      const response = await fetch(event.request, { cache: 'no-cache' });
      if (response && response.ok) {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(event.request, response.clone());
      }
      return response;
    } catch (error) {
      const cached = await caches.match(event.request);
      if (cached) return cached;
      throw error;
    }
  })());
});
