/* Próximo Passo: abre na hora, direto do aparelho, e recebe avisos. Só guarda arquivos do app, nunca dados da mentoria. */
const V = 'proximo-passo-1.0.2';
const BASE = ['./', 'app.css', 'config.js', 'base.js', 'textos.js', 'mentorado.js', 'mentor.js', 'app.js', 'vendor/supabase.js', 'manifest.webmanifest', 'fontes/bodoni.woff2', 'fontes/bodoni-i.woff2', 'fontes/manrope.woff2', 'icon.svg', 'icon-192.png', 'icon-512.png'];
/* As versões até 1.0.1 buscavam tudo na rede: a página aberta por elas já está com os arquivos novos, então a troca é imediata.
   Daqui em diante a versão nova baixa por trás e espera; a página pede a troca na próxima abertura, para nunca misturar versões. */
const ANTIGAS = ['proximo-passo-1.0.0', 'proximo-passo-1.0.1'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(BASE.map(u => new Request(u, { cache: 'reload' })))).then(() => caches.keys()).then(k => { if (k.some(n => ANTIGAS.includes(n))) return self.skipWaiting(); })));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('proximo-passo-') && n !== V).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'troca') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(new URL('./', location).pathname)) return;
  e.respondWith(caches.open(V).then(c => e.request.mode === 'navigate' ? c.match('./') : c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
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
