/* Sentra service worker: app shell offline, assets cached, live data always from the network (last good copy when offline). */
const VERSION = 'sentra-v11';
const SHELL = ['/', '/app', '/assets/css/themes.css', '/assets/css/app.css', '/assets/css/site.css',
  '/assets/js/engine.js', '/assets/js/icons.js', '/assets/js/store.js', '/assets/js/chart.js', '/assets/js/app.js', '/assets/js/common.js', '/assets/js/home.js', '/assets/js/wave.js', '/assets/js/liquid.js', '/assets/js/how.js',
  '/assets/js/views/overview.js', '/assets/js/views/markets.js', '/assets/js/views/token.js', '/assets/js/views/check.js', '/assets/js/views/alerts.js', '/assets/js/views/docs.js',
  '/assets/fonts/plus-jakarta-sans-latin-wght-normal.woff2', '/assets/fonts/geist-mono-latin-wght-normal.woff2', '/assets/favicon.svg'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.startsWith('/api/')) {
    e.respondWith(fetch(e.request).then((r) => { const copy = r.clone(); if (r.ok) caches.open(VERSION).then((c) => c.put('/api/market', copy)); return r; })
      .catch(() => caches.match('/api/market').then((r) => r || new Response(JSON.stringify({ error: 'offline' }), { status: 503, headers: { 'content-type': 'application/json' } }))));
    return;
  }
  if (e.request.mode === 'navigate') {
    const fallback = url.pathname.startsWith('/app') ? '/app' : '/';
    e.respondWith(fetch(e.request).then((r) => { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(fallback, copy)); return r; }).catch(() => caches.match(fallback)));
    return;
  }
  if (url.pathname.startsWith('/assets/')) {
    e.respondWith(caches.match(e.request).then((hit) => {
      const net = fetch(e.request).then((r) => { if (r.ok) { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); } return r; });
      return hit || net;
    }));
  }
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const to = (e.notification.data && e.notification.data.url) || '/app/alerts';
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then((cs) => { const c = cs.find((x) => x.url.includes('/app')); if (c) { c.navigate(to); return c.focus(); } return self.clients.openWindow(to); }));
});
