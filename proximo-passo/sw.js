/* Próximo Passo: abre sem internet e recebe avisos. Só guarda arquivos do app, nunca dados da mentoria. */
const V = 'proximo-passo-1.0.1';
const BASE = ['./', 'app.css', 'config.js', 'base.js', 'textos.js', 'mentorado.js', 'mentor.js', 'app.js', 'vendor/supabase.js', 'manifest.webmanifest', 'fontes/bodoni.woff2', 'fontes/bodoni-i.woff2', 'fontes/manrope.woff2', 'icon.svg', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(BASE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('proximo-passo-') && n !== V).map(n => caches.delete(n)))).then(() => self.clients.claim())));
/* Rede primeiro (para nunca misturar versões); sem internet, usa a cópia guardada. */
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(new URL('./', location).pathname)) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok && !r.redirected && r.status === 200) { const c = r.clone(); e.waitUntil(caches.open(V).then(k => k.put(e.request, c))); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('./') : Response.error()))));
});
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch (_) {}
  e.waitUntil(self.registration.showNotification('Próximo Passo', { body: d.t || 'Você tem um aviso novo', icon: 'icon-192.png', badge: 'icon-192.png', lang: 'pt-BR', data: d.r || '' }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL('./#' + (e.notification.data || ''), location).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const c = cs.find(x => new URL(x.url).pathname.startsWith(new URL('./', location).pathname));
    return c ? c.focus().then(() => c.postMessage({ rota: e.notification.data || '' })) : self.clients.openWindow(url);
  }));
});
