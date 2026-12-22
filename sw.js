// Cache simple para abrir el juego y el reglamento sin conexión
const C = 'truco-v23';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(['./', './index.html', './jardin.css', './jardin.js', './jardin.svg', './verde.css', './extras.css', './extras.js', './puntos.js', './inicio.js', './nube.js', './chinchon.js', './chinchon.css', './chinchon-engine.js', './chinchon-online.js', './chinchon-online.css', './icono.svg', './manifest.webmanifest']).catch(() => {}))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { const cp = r.clone(); caches.open(C).then(c => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request).then(m => m || caches.match('./index.html'))));
});
