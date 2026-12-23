/* Offline-Cache: App-Dateien werden beim ersten Laden gespeichert. Version erhoehen, wenn sich Dateien aendern. */
const CACHE = 'sv-v39';
const FILES = ['./', 'index.html', 'css/app.css', 'js/flags.js', 'js/theme.js', 'js/perf.js', 'js/thumbs.js', 'js/safety.js', 'js/audio.js',
  'js/shaders.js', 'js/clips.js', 'js/reef.js', 'js/beat.js', 'js/body-shaders.js', 'js/body.js', 'js/renderer.js', 'js/autopilot.js', 'js/style.js', 'js/organism.js', 'js/app.js', 'manifest.webmanifest', 'icon.svg'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
/* Netz zuerst (immer aktuell), Cache als Rueckfall ohne Verbindung */
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    // no-cache: immer beim Server nachfragen, sonst liefert der HTTP-Cache bis zu 10 min alte Dateien
    fetch(e.request, { cache: 'no-cache' }).then(r => {
      const copy = r.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
