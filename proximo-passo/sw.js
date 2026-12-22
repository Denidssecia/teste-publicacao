/* Próximo Passo: abre na hora, direto do aparelho, e recebe avisos. Só guarda arquivos do app, nunca dados da mentoria. */
const V = 'proximo-passo-1.1.0';
const BASE = {
  './': '4cb9233be5b57d0c79105f58852d87e5cd07ea32cf343a126ed314175f26a150',
  'app.css': '4298d0d45e830b3ccc13a458f4484fa037e8dd4aa0858089c4603da644370970',
  'config.js': '1aafedbe3024f850556f7c2a31863f75536a81c27adfdb564ac1efa03755a691',
  'base.js': '8803cb23fb2263b43673c3303d5df0344fd392c4c550146d32e13c4ffba1f6f1',
  'textos.js': '4add3641e4127be5486a07a8a0b5a7894e6490dfbf88e12ef4c38ce953865425',
  'mentorado.js': 'b2316b18808f3ef27077c80ffcf970149853f5548c16d60ee4fdf62243f37a26',
  'mentor.js': 'bbe678ed3ef9f24eaebba6e3283c6f595da043253e2fcfa3afc4020e9854c06b',
  'app.js': 'e05bd3a93fe818a339b294dcf60677f5258de3d8aa5f8a1fd605415c507b9bcf',
  'vendor/supabase.js': '4ec3b7e87b1e41c3b11e62ff3a5a066bb8f35cc18a9f06ea97e03ed58952b782',
  'manifest.webmanifest': 'd5a44cddd169045536564245545267a164d505683d1917afca2765e53edaf6e0',
  'fontes/bodoni.woff2': 'c032219ef636f7b4932f7d1dc91bdab602c970f090770b546bea4effaab3463c',
  'fontes/bodoni-i.woff2': 'b737328c13b92784ee78d99e62e3bcc38eeef0f2dba41d107637b3acea46781f',
  'fontes/manrope.woff2': '8c2def024c1bf31aacf3624ae3c4d701269b4ec3dc765c04830839f0d36b2d9e',
  'icon.svg': 'a978b55b714ad3df2a4f1bc5cb6ac1ea9adf502b464edaf61cc87fdfe650c4e3',
  'icon-192.png': '60c7acb5b6e2ae95726ac79fe65d1669b9db7c5398e050f0b1a54e44ef6f6e5b',
  'icon-512.png': 'b24140e91319a3e53ee4ce120dfe5c58d961af56cdbfa09416e8833cc51510b9'
};
/* As versões até 1.0.1 buscavam tudo na rede: a página aberta por elas já está com os arquivos novos, então a troca é imediata.
   Daqui em diante a versão nova baixa por trás e espera; a página pede a troca na próxima abertura, para nunca misturar versões. */
const ANTIGAS = ['proximo-passo-1.0.0', 'proximo-passo-1.0.1'];
/* Logo após uma publicação, a rede pode entregar um arquivo novo e outro antigo. Só guarda se todos conferirem; senão, tenta na próxima abertura. */
async function guardaTudo() {
  const r = await Promise.all(Object.entries(BASE).map(async ([u, h]) => {
    const x = await fetch(u, { cache: 'reload' }); if (!x.ok) throw new Error('faltou ' + u);
    const d = [...new Uint8Array(await crypto.subtle.digest('SHA-256', await x.clone().arrayBuffer()))].map(n => n.toString(16).padStart(2, '0')).join('');
    if (d !== h) throw new Error('versão misturada: ' + u); return [u, x];
  }));
  const c = await caches.open(V); await Promise.all(r.map(([u, x]) => c.put(u, x)));
}
self.addEventListener('install', e => e.waitUntil(guardaTudo().then(() => caches.keys()).then(k => { if (k.some(n => ANTIGAS.includes(n))) return self.skipWaiting(); })));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('proximo-passo-') && n !== V).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'troca') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  /* Foto ou vídeo que veio pelo Compartilhar do celular: fica numa gaveta até a pessoa dizer onde usar, e então é apagado. */
  if (e.request.method === 'POST' && u.href === new URL('recebe', location).href) return e.respondWith((async () => {
    try {
      const f = (await e.request.formData()).get('arquivo');
      if (f?.size) await (await caches.open('pp-recebido')).put('arquivo', new Response(f, { headers: { 'content-type': f.type || 'application/octet-stream', 'x-nome': encodeURIComponent(f.name || 'arquivo'), 'x-em': String(Date.now()) } }));
    } catch (_) {}
    return Response.redirect(new URL('./#recebido', location).href, 303);
  })());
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
