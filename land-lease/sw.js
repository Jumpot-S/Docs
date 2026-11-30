// Service worker: offline app shell (stale-while-revalidate)
const V = 'landlease-v7';
const ASSETS = ['./', 'index.html', 'css/style.css', 'js/app.js', 'js/util.js', 'js/store.js', 'js/template.js', 'js/sigpad.js', 'js/defaults.js', 'js/wire.js',
  'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
  
  ...[400, 600, 700].flatMap(w => ['thai', 'latin'].map(s => `fonts/sarabun-${s}-${w}-normal.woff2`))];

self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(ASSETS))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => {
    const net = fetch(e.request).then(r => {
      if (r.ok || r.type === 'opaque') { const cp = r.clone(); caches.open(V).then(c => c.put(e.request, cp)); }
      return r;
    }).catch(() => hit);
    return hit || net;
  }));
});
