// Funciona sem internet, recebe o Compartilhar do Android e mostra o aviso de pedido novo.
const V = 'nc-v2', RAIZ = '/nossas-compras/';
const ARQ = ['', 'app.css', 'app.js', 'jsQR.js', 'manifest.webmanifest', 'icones/icone-192.png', 'icones/icone-512.png', 'icones/aviso.png', ...[400, 500, 600, 700].map(w => `fontes/barlow-${w}.woff2`), 'fontes/barlow-condensed-700.woff2'].map(x => RAIZ + x);
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(ARQ.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
// Só apaga cópias deste app: os outros apps do mesmo endereço têm as deles.
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => /^nc-v/.test(x) && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (u.origin !== location.origin || !u.pathname.startsWith(RAIZ)) return;
  if (e.request.method === 'POST' && u.pathname === RAIZ + 'compartilhar') return e.respondWith(recebe(e.request));
  if (e.request.method !== 'GET' || u.pathname.startsWith(RAIZ + 'api/')) return;
  const chave = e.request.mode === 'navigate' ? RAIZ : u.pathname;
  e.respondWith(fetch(e.request).then(r => { if (r.ok && !r.redirected) { const c = r.clone(); e.waitUntil(caches.open(V).then(x => x.put(chave, c))); } return r; })
    .catch(async () => await caches.match(chave, { cacheName: V }) || Response.error()));
});
async function recebe(req) {
  try {
    const f = await req.formData(), a = f.get('audio'), t = ['titulo', 'texto', 'endereco'].map(k => f.get(k)).filter(x => typeof x === 'string' && x).join('\n'), c = await caches.open('nc-recebido');
    await Promise.all(['audio', 'texto'].map(k => c.delete(k)));
    if (a && a.size) await c.put('audio', new Response(a)); else if (t) await c.put('texto', new Response(t)); else throw 0;
    return Response.redirect(RAIZ + '?compartilhado=1', 303);
  } catch { return Response.redirect(RAIZ + '?compartilhado=erro', 303); }
}
self.addEventListener('push', e => e.waitUntil((async () => {
  const abertas = (await self.clients.matchAll({ type: 'window' })).filter(c => c.url.includes(RAIZ) && c.visibilityState === 'visible');
  if (abertas.length) return abertas.forEach(c => c.postMessage('novidade'));
  let r = {}; try { r = await (await fetch(RAIZ + 'api/novidades', { method: 'POST', headers: { 'x-app': '1', 'content-type': 'application/json' }, body: '{}' })).json(); } catch { }
  const i = r.itens || [];
  // Soma com o aviso que ainda está na tela, para nenhum pedido sumir.
  const antes = (await self.registration.getNotifications({ tag: 'pedido' })).flatMap(n => n.data || []), tudo = [...antes, ...i].slice(-12);
  await self.registration.showNotification(tudo.length > 1 ? `${tudo.length} pedidos novos!` : 'Pedido novo!', { body: tudo.join('\n') || 'Entrou coisa nova na lista. Toque para ver.', tag: 'pedido', renotify: true, requireInteraction: true, data: tudo,
    icon: RAIZ + 'icones/icone-192.png', badge: RAIZ + 'icones/aviso.png', vibrate: [500, 150, 500, 150, 900] });
})()));
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then(a => { const c = a.find(c => c.url.includes(RAIZ)); return c ? c.focus() : self.clients.openWindow(RAIZ); })); });
