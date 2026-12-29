/* Próximo Passo: abre na hora, direto do aparelho, e recebe avisos. Só guarda arquivos do app, nunca dados da mentoria. */
const V = 'proximo-passo-1.2.0';
const BASE = {
  './': '4cb9233be5b57d0c79105f58852d87e5cd07ea32cf343a126ed314175f26a150',
  'app.css': '804d87b44f7fdbad57c09f0edd8ae0ee4376b45d42f76c0447e5f716db4e2c03',
  'config.js': '97d9922353515bde317e535523816b294f19ac94ed97ecf7213b5252fcca64a1',
  'base.js': '142f625e7a2e7dd2fef425f4a0a22e53c02cda79ce47a9a70c0cef80a0f61de0',
  'textos.js': 'd41f72e9ecd616b017a200c94e8ec0e96965dc0709b1f485060caedbceb46dcc',
  'mentorado.js': '8904bf2ce38def0bf2ac9d05206357af0b888cd8d5f5a0eb7267a8f32aba8680',
  'mentor.js': 'cfdc9ce6926dd93b2fcfca73e43f4247e124eba82ca93c5215f32ae8a2885886',
  'app.js': 'f10f953c71c51f7a9b2ae8907464b9e28e0dfa7f3dbca941672c0b5639a4fae5',
  'vendor/supabase.js': '4ec3b7e87b1e41c3b11e62ff3a5a066bb8f35cc18a9f06ea97e03ed58952b782',
  'manifest.webmanifest': 'd5a44cddd169045536564245545267a164d505683d1917afca2765e53edaf6e0',
  'fontes/bodoni.woff2': 'c032219ef636f7b4932f7d1dc91bdab602c970f090770b546bea4effaab3463c',
  'fontes/bodoni-i.woff2': 'b737328c13b92784ee78d99e62e3bcc38eeef0f2dba41d107637b3acea46781f',
  'fontes/manrope.woff2': '8c2def024c1bf31aacf3624ae3c4d701269b4ec3dc765c04830839f0d36b2d9e',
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
