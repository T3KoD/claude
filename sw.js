/* Second brain — service worker : permet d'ouvrir l'app sans réseau.
   Le code de l'app est gardé en cache ; tes données, elles, viennent de
   Google Drive (et d'une copie locale gardée par la page dans IndexedDB). */
const CACHE = 'secondbrain-v5';
const ESSENTIELS = ['./', 'index.html', 'manifest.webmanifest', 'lib/pdf.min.js', 'lib/pdf.worker.min.js', 'lib/mathjax/tex-svg.js',
  'icones/icone-192.png', 'icones/icone-512.png', 'icones/icone-180.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ESSENTIELS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(cles => Promise.all(cles.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;   // Google Drive, Google connexion : jamais en cache
  const page = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('index.html');
  if (page) {
    // La page : d'abord le réseau (pour avoir les mises à jour), sinon la copie.
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      try {
        const r = await Promise.race([fetch(url.href, { cache: 'no-cache', credentials: 'same-origin' }), new Promise((_, rej) => setTimeout(() => rej(new Error('lent')), 4000))]);
        if (r.ok) c.put('index.html', r.clone());
        return r;
      } catch (_) { return (await c.match('index.html')) || (await c.match('./')) || Response.error(); }
    })());
    return;
  }
  // Le reste (bibliothèques, icônes) : la copie d'abord, sinon le réseau (et on garde une copie).
  e.respondWith((async () => {
    const c = await caches.open(CACHE), deja = await c.match(req, { ignoreSearch: true });
    if (deja) return deja;
    const r = await fetch(req);
    if (r.ok) c.put(req, r.clone());
    return r;
  })());
});
