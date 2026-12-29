/* FalaGrana — service worker (funciona offline) */
const CACHE = 'falagrana-v2.1.1';
const ARQUIVOS = ['./', 'styles.css', 'app.js', 'parser.js', 'categorias.js', 'config.js', 'dados.js', 'microfone.js', 'comissoes.js', 'importar.js', 'nuvem.js', 'faturas.js', 'cartoes.js', 'instalar.js', 'manifest.webmanifest', 'og-imagem.png',
  'fonts/inter-Regular.woff', 'fonts/inter-SemiBold.woff', 'fonts/inter-ExtraBold.woff',
  'icons/icon-32.png', 'icons/icon-96.png', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-192.png', 'icons/maskable-512.png'];
const doApp = (r, o) => caches.open(CACHE).then((c) => c.match(r, o));
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('falagrana-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request;
  const u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/api/')) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((r) => {
      // página com erro não substitui a que funciona
      if (r.ok) { const cp = r.clone(); caches.open(CACHE).then((c) => c.put('./', cp)); return r; }
      return doApp('./').then((hit) => hit || r);
    }).catch(() => doApp('./')));
    return;
  }
  e.respondWith(doApp(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((r) => { if (r.ok) { const cp = r.clone(); caches.open(CACHE).then((c) => c.put(req, cp)); } return r; })));
});
