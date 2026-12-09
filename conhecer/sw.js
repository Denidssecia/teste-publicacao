/* Service worker simples: nunca falha na instalação. */
const CACHE = 'conhecer-v8';
self.addEventListener('install', e => { self.skipWaiting(); });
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
    }).catch(() => caches.match(e.request).then(r => r || caches.match(new URL('./', self.location).href)))
  );
});
