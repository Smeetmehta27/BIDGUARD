/**
 * BIDGUARD — Evidence Ledger Offline-First Service Worker
 *
 * Precache manifest is deterministically injected at build time from the actual
 * Vite production output in dist/ (including hashed JS, CSS, PDF.js worker,
 * manifest, and BIDGUARD brand icons).
 */
const CACHE_PREFIX = 'bidguard-evidence-ledger-';
const CACHE_VERSION = '__BIDGUARD_BUILD_HASH__';
const CACHE_NAME = `${CACHE_PREFIX}${CACHE_VERSION}`;

const PRECACHE_ASSETS = /* __BIDGUARD_PRECACHE_MANIFEST__ */ [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/icon-192.png',
  '/icon-512.png',
  '/icon-maskable-512.png',
  '/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      // Populate the new versioned cache completely before activating.
      // Current active caches are untouched if any asset fails to fetch.
      await cache.addAll(PRECACHE_ASSETS);
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // Clean up obsolete BIDGUARD Evidence Ledger caches matching the exact CACHE_PREFIX
      // only after the new cache is completely populated and ready.
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  let url;
  try {
    url = new URL(event.request.url);
  } catch {
    return;
  }

  // Only handle same-origin HTTP(S) requests
  if (
    (url.protocol !== 'http:' && url.protocol !== 'https:') ||
    url.origin !== self.location.origin
  ) {
    return;
  }

  const isNavigation =
    event.request.mode === 'navigate' ||
    event.request.destination === 'document' ||
    (event.request.headers.get('accept') || '').includes('text/html');

  if (isNavigation) {
    event.respondWith(
      (async () => {
        try {
          const networkResponse = await fetch(event.request);
          if (networkResponse && networkResponse.ok && networkResponse.status === 200) {
            const cache = await caches.open(CACHE_NAME);
            await cache.put('/index.html', networkResponse.clone());
            return networkResponse;
          }
        } catch {
          // Network unavailable — fall back to precached SPA shell below
        }

        const cachedShell =
          (await caches.match('/index.html', { ignoreSearch: true })) ||
          (await caches.match('/', { ignoreSearch: true }));
        if (cachedShell) {
          return cachedShell;
        }
        return new Response('Offline — application shell unavailable', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        });
      })()
    );
    return;
  }

  // Static & hashed assets (JS, CSS, PDF.js worker, icons, manifest): Cache-first with safe network fallback
  event.respondWith(
    (async () => {
      const cachedResponse =
        (await caches.match(event.request)) ||
        (await caches.match(url.pathname, { ignoreSearch: true }));
      if (cachedResponse) {
        return cachedResponse;
      }

      const networkResponse = await fetch(event.request);
      // Never cache failed, non-200, or opaque responses
      if (
        networkResponse &&
        networkResponse.ok &&
        networkResponse.status === 200 &&
        (networkResponse.type === 'basic' || networkResponse.type === 'default')
      ) {
        const responseToCache = networkResponse.clone();
        const cache = await caches.open(CACHE_NAME);
        await cache.put(event.request, responseToCache);
      }
      return networkResponse;
    })()
  );
});
