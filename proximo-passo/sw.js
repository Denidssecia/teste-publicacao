/* Próximo Passo: abre na hora, direto do aparelho, e recebe avisos. Só guarda arquivos do app, nunca dados da mentoria. */
const V = 'proximo-passo-1.4.2';
const BASE = {
  './': '0828ac5b2c7e4c7d39b052ae0339cac4f3eb44fac19eefc3a0c196d95119fa30',
  'app.css': 'bde04887220e09c0cfd8014dce5ebd6134856e3174d9d79707b78e9c89e2f9af',
  'config.js': '40193f50adc286d7bae27971b200c2a5d6e47779e9dcb86bc824520e4bf64c28',
  'base.js': '58afaa46f880251338204f07d416f94fca152c9727e771b4166b1e1940e9d8d3',
  'textos.js': '17c5b29b269ff37605e445d11ab3782063bf07cc7324956b6888b9effe0ae49c',
  'mentorado.js': '5cc8322b0ae42090d350fb5c12d4b7a2c2cc7baf787e43d3c344670b13362a9f',
  'mentor.js': '77da497d88f4262b5c30c007996c45efc4de01cb7b1372a4800fb4f6d13ab0ce',
  'pdf.js': 'a8f741cbc55dafe5d4c6c148890412f1b3b2e1aab52f29543112948d40adfabe',
  'app.js': '9a19cddb77a05265d1ceef1eb511fb1448aaa215a1e4aa8d531504858e5bdef0',
  'vendor/supabase.js': '4ec3b7e87b1e41c3b11e62ff3a5a066bb8f35cc18a9f06ea97e03ed58952b782',
  'manifest.webmanifest': 'd5a44cddd169045536564245545267a164d505683d1917afca2765e53edaf6e0',
  'fontes/bodoni.woff2': 'c032219ef636f7b4932f7d1dc91bdab602c970f090770b546bea4effaab3463c',
  'fontes/bodoni-i.woff2': 'b737328c13b92784ee78d99e62e3bcc38eeef0f2dba41d107637b3acea46781f',
  'fontes/manrope.woff2': '8c2def024c1bf31aacf3624ae3c4d701269b4ec3dc765c04830839f0d36b2d9e',
  'fontes/pdf-titulo.ttf': 'ab7097ee897958edd7f5894f5e091e4510bd8e49b472fee6daff44df79480e6c',
  'fontes/pdf-texto.ttf': '4271a293df51721e4618d23c3afddb2fdf95c38c08987a63db1e8bc25313ab2e',
  'fontes/pdf-forte.ttf': '2c87cce8b537046a1e97eb83f4416cd7d915eeeff702b3d95147c53fce0f8398',
  'icon.svg': 'a978b55b714ad3df2a4f1bc5cb6ac1ea9adf502b464edaf61cc87fdfe650c4e3',
  'icon-192.png': '60c7acb5b6e2ae95726ac79fe65d1669b9db7c5398e050f0b1a54e44ef6f6e5b',
  'icon-512.png': 'b24140e91319a3e53ee4ce120dfe5c58d961af56cdbfa09416e8833cc51510b9'
};
/* Até a 1.1.0 a página só trocava de versão na abertura seguinte. Para ela, a troca é feita por aqui. Da 1.1.1 em diante, quem pede é a página, na hora em que não atrapalha. */
const ANTIGAS = ['proximo-passo-1.0.0', 'proximo-passo-1.0.1', 'proximo-passo-1.0.2', 'proximo-passo-1.0.3', 'proximo-passo-1.0.4', 'proximo-passo-1.1.0'], INICIO = Date.now();
const nossas = async () => (await caches.keys()).filter(n => n.startsWith('proximo-passo-'));
const digital = async x => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await x.clone().arrayBuffer()))].map(n => n.toString(16).padStart(2, '0')).join('');
/* Baixa só o que mudou e guarda cada arquivo assim que ele confere: em internet lenta, a tentativa seguinte continua de onde parou.
   A versão só entra quando todos conferem, para nunca misturar arquivos novos e antigos. */
async function guardaTudo() {
  const c = await caches.open(V), outras = await Promise.all((await nossas()).map(n => caches.open(n)));
  const r = await Promise.allSettled(Object.entries(BASE).map(async ([u, h]) => {
    for (const o of outras) { const x = await o.match(u); if (x && await digital(x) === h) return c.put(u, x); }
    const x = await fetch(u, { cache: 'no-cache' }); if (!x.ok) throw new Error('faltou ' + u);
    if (await digital(x) !== h) throw new Error('versão misturada: ' + u);
    await c.put(u, x);
  }));
  const f = r.find(x => x.status === 'rejected'); if (f) throw f.reason;
}
self.addEventListener('install', e => e.waitUntil(guardaTudo().then(nossas).then(k => { if (k.some(n => ANTIGAS.includes(n))) return self.skipWaiting(); })));
self.addEventListener('activate', e => e.waitUntil((async () => {
  const k = await nossas(), antiga = k.some(n => ANTIGAS.includes(n));
  await Promise.all(k.filter(n => n !== V).map(n => caches.delete(n))); await self.clients.claim();
  /* Página antiga recém-aberta ou em segundo plano: recarrega já na versão nova. Se a pessoa já está no meio de algo, fica para a próxima abertura. */
  if (antiga) for (const p of await self.clients.matchAll({ type: 'window' })) if (Date.now() - INICIO < 45000 || p.visibilityState === 'hidden') { const u = new URL(p.url); if (u.pathname !== new URL('./', location).pathname) continue; u.search = '?v=' + V.slice(14); p.navigate(u.href).catch(() => {}); }
})()));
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
