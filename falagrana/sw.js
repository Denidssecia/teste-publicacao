/* FalaGrana — service worker (funciona offline) */
const CACHE = 'falagrana-v2.4.0';
// a página é conferida pela versão escrita nela; os outros arquivos, pelo começo do SHA-256 (gerado por script a cada publicação)
const ARQUIVOS = {
  './': 'data-versao="2.4.0"',
  'styles.css': '7190907764aa4320',
  'app.js': '25806087dfc63065',
  'parser.js': 'a9f7f2be83070b61',
  'categorias.js': '8c5bfd6cd7c42139',
  'config.js': 'dab17fe109f13927',
  'dados.js': '60107ab1c2de44a2',
  'microfone.js': 'db3ecd6b18b2c064',
  'comissoes.js': '178c90f9506f6294',
  'contas.js': 'bba70527d65904e1',
  'importar.js': '0ade8375ee5cfef1',
  'nuvem.js': '508cdef3f29c845c',
  'faturas.js': '419b63544734114a',
  'cartoes.js': '9f898b261e02e2e4',
  'instalar.js': '623541d30d756512',
  'manifest.webmanifest': '14ad532be7293ed0',
  'og-imagem.png': '98dc0bb7f22a3b74',
  'fonts/inter-Regular.woff': 'd43b48f05ca8b1eb',
  'fonts/inter-SemiBold.woff': 'fa9c50e828bf7a6f',
  'fonts/inter-ExtraBold.woff': 'f69c34efb1531804',
  'icons/icon-32.png': 'b47ffb4388fee41c',
  'icons/icon-96.png': '9f69c248cfe21ca4',
  'icons/icon-180.png': '17df19c10ba9e437',
  'icons/icon-192.png': '4327df1fee70f9d8',
  'icons/icon-512.png': '04857a0f38399e09',
  'icons/maskable-192.png': 'd66e4107127698dd',
  'icons/maskable-512.png': '98dc0bb7f22a3b74',
};
const doApp = (r, o) => caches.open(CACHE).then((c) => c.match(r, o));
// só instala se todos os arquivos forem desta versão; se vier algum antigo, desiste e o celular tenta de novo na próxima abertura
async function guardar() {
  const prontos = await Promise.all(Object.entries(ARQUIVOS).map(async ([nome, marca]) => {
    const r = await fetch(nome, { cache: 'no-cache' });
    if (!r.ok) throw new Error('faltou ' + nome);
    const b = await r.clone().arrayBuffer(), h = new Uint8Array(await crypto.subtle.digest('SHA-256', b));
    const certo = nome === './' ? new TextDecoder().decode(b).includes(marca) : [...h.slice(0, 8)].map((x) => x.toString(16).padStart(2, '0')).join('') === marca;
    if (!certo) throw new Error('versão misturada: ' + nome);
    return [nome, r];
  }));
  const c = await caches.open(CACHE);
  await Promise.all(prontos.map(([nome, r]) => c.put(nome, r)));
}
self.addEventListener('install', (e) => { e.waitUntil(guardar().then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('falagrana-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request;
  const u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/api/')) return;
  // a página sai do mesmo pacote do código, para nunca misturar versões; a versão nova chega pela atualização deste arquivo
  if (req.mode === 'navigate') { e.respondWith(doApp('./').then((hit) => hit || fetch(req))); return; }
  e.respondWith(doApp(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((r) => { if (r.ok) { const cp = r.clone(); caches.open(CACHE).then((c) => c.put(req, cp)); } return r; })));
});
