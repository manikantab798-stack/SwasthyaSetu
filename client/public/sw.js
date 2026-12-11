const SHELL_CACHE = 'swasthya-setu-shell-v2';
const RUNTIME_CACHE = 'swasthya-setu-runtime-v2';
const API_CACHE = 'swasthya-setu-api-v2';

const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png',
  '/apple-touch-icon.png',
  '/swasthya-logo.jpg',
  '/doctor-hero.png'
];

// Read-only API endpoints safe to serve from cache when rural connectivity drops
const CACHEABLE_API_PREFIXES = [
  '/api/symptoms',
  '/api/facilities',
  '/api/content/',
  '/api/medications',
  '/api/recommendations'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  const validCaches = new Set([SHELL_CACHE, RUNTIME_CACHE, API_CACHE]);
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !validCaches.has(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (!url.protocol.startsWith('http')) return;

  // Skip Vite dev HMR, WebSocket, and source module endpoints so dev edits are never served stale
  if (
    url.pathname.startsWith('/@') ||
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/node_modules/') ||
    /\.(jsx|tsx|ts)(\?|$)/.test(url.pathname) ||
    url.searchParams.has('t') ||
    url.pathname.includes('__vite_ping')
  ) {
    return;
  }

  // 1. API calls: never cache auth/OCR/mutations; network-first for safe read-only GETs
  if (url.pathname.startsWith('/api/')) {
    const canCacheApi = CACHEABLE_API_PREFIXES.some((prefix) => url.pathname.startsWith(prefix));
    if (!canCacheApi) return;

    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(API_CACHE).then((c) => c.put(request, copy));
          }
          return res;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  // 2. SPA Page Navigations: network-first, fallback to cached shell index.html
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(SHELL_CACHE).then((c) => c.put('/index.html', copy));
          }
          return res;
        })
        .catch(() => caches.match('/index.html'))
    );
    return;
  }

  // 3. Static assets, OCR traineddata, samples & fonts: stale-while-revalidate / cache fallback
  const isSameOrigin = url.origin === self.location.origin;
  const isGoogleFont = url.origin.includes('fonts.googleapis.com') || url.origin.includes('fonts.gstatic.com');
  if (isSameOrigin || isGoogleFont) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request)
          .then((res) => {
            if (res && (res.ok || res.type === 'opaque')) {
              const copy = res.clone();
              caches.open(RUNTIME_CACHE).then((c) => c.put(request, copy));
            }
            return res;
          })
          .catch(() => cached);

        return cached || networkFetch;
      })
    );
  }
});
