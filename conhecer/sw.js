/* Service worker do CONHECER v10: guarda o app no celular para abrir mesmo sem internet. */
const CACHE = 'conhecer-v10';
const BASE = [
  './', 'index.html', 'manifest.webmanifest', 'config.js', 'conteudo.js', 'pdf.js', 'app.js',
  'login.js?v=11', 'loja.js?v=1', 'login.css', 'gamificacao.css', 'vendor/supabase.js?v=2.49.4',
  'icon.svg', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'privacidade.html'
];
self.addEventListener('install', e => {
  /* guarda o básico; se algum arquivo falhar, instala assim mesmo */
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(BASE.map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  /* apaga só caches antigos do CONHECER (o endereço é dividido com outros apps) */
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.indexOf('conhecer-') === 0 && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
/* Rede primeiro; se estiver sem internet, usa o que já foi guardado. */
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(
    fetch(e.request).then(r => {
      if (r.ok && !r.redirected) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: e.request.mode === 'navigate' }).then(r => r || caches.match(new URL('./', self.location).href)))
  );
});
