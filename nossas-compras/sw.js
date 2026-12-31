// Funciona sem internet, recebe o Compartilhar do Android e mostra o aviso de pedido novo.
const V = 'nc-v16', RAIZ = '/nossas-compras/';
const ARQ = ['', 'app.css', 'app.js', 'jsQR.js', 'leitor.js', 'manifest.webmanifest', 'icones/icone-192.png', 'icones/icone-512.png', 'icones/aviso.png', ...[400, 500, 600, 700].map(w => `fontes/barlow-${w}.woff2`), 'fontes/barlow-condensed-700.woff2', ...['inicio', 'confira', 'mais', 'enviada', 'faltou'].map(x => `voz/${x}.mp3`)].map(x => RAIZ + x);
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(ARQ.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
// Só apaga cópias deste app: os outros apps do mesmo endereço têm as deles.
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => /^nc-v/.test(x) && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim()).then(renova)));
// Telas abertas desde uma versão que não sabe se atualizar (não respondem) são recarregadas daqui.
const renova = async () => Promise.all((await self.clients.matchAll({ type: 'window' })).filter(c => new URL(c.url).pathname.startsWith(RAIZ)).map(async c => {
  const sabe = await new Promise(ok => { const m = new MessageChannel(); m.port1.onmessage = () => ok(1); setTimeout(ok, 2500); c.postMessage('versao', [m.port2]); });
  if (!sabe) c.navigate(c.url).catch(() => { }); // sem await: a página nova espera esta ativação terminar
}));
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
    const f = await req.formData(), a = f.getAll('audio').filter(x => x && x.size).slice(0, 10), t = ['titulo', 'texto', 'endereco'].map(k => f.get(k)).filter(x => typeof x === 'string' && x).join('\n'), c = await caches.open('nc-recebido');
    await Promise.all((await c.keys()).map(k => c.delete(k)));
    if (a.length) await Promise.all(a.map((x, i) => c.put('audio' + i, new Response(x)))); else if (t) await c.put('texto', new Response(t)); else throw 0;
    return Response.redirect(RAIZ + '?compartilhado=1', 303);
  } catch { return Response.redirect(RAIZ + '?compartilhado=erro', 303); }
}
self.addEventListener('push', e => e.waitUntil((async () => {
  const abertas = (await self.clients.matchAll({ type: 'window' })).filter(c => c.url.includes(RAIZ) && c.visibilityState === 'visible');
  if (abertas.length) return abertas.forEach(c => c.postMessage('novidade'));
  let r = {}; try { r = await (await fetch(RAIZ + 'api/novidades', { method: 'POST', headers: { 'x-app': '1', 'content-type': 'application/json' }, body: '{}' })).json(); } catch { }
  const i = r.itens || [];
  // Soma com o aviso que ainda está na tela, para nenhum pedido sumir.
  const antes = (await self.registration.getNotifications({ tag: 'pedido' })).flatMap(n => n.data?.t || []), tudo = [...antes, ...i].slice(-12);
  await self.registration.showNotification(tudo.length > 1 ? `${tudo.length} pedidos novos!` : 'Pedido novo!', { body: tudo.join('\n') || 'Entrou coisa nova na lista. Toque para ver.', tag: 'pedido', renotify: true, requireInteraction: true, data: { t: tudo, lista: r.lista || '' },
    icon: RAIZ + 'icones/icone-192.png', badge: RAIZ + 'icones/aviso.png', vibrate: [500, 150, 500, 150, 900] });
})()));
self.addEventListener('notificationclick', e => { const l = e.notification.data?.lista; e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then(a => { const c = a.find(c => c.url.includes(RAIZ)); if (!c) return self.clients.openWindow(RAIZ + (l ? '#lista=' + l : '')); if (l) c.postMessage({ lista: l }); return c.focus(); })); });
