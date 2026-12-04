// Service worker — guarda o app no celular para abrir mesmo com internet fraca.
// Ao publicar versão nova, troque o número abaixo (ap-v3 → ap-v4...).
const CACHE = "ap-coleta-v12";
const ARQUIVOS = ["./", "index.html", "style.css", "config.js", "regras.js", "api.js", "app.js", "manifest.webmanifest",
  "icons/icon.svg", "icons/maskable.svg", "icons/logo-cor.svg",
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(ARQUIVOS.map((u) => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.hostname.endsWith("supabase.co")) return; // dados sempre ao vivo
  const proprio = u.origin === self.location.origin;
  if (proprio) {
    // arquivos do app: busca o mais novo; sem internet, usa o guardado
    e.respondWith(fetch(e.request).then((r) => { const cp = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, cp)); return r; })
      .catch(() => caches.match(e.request).then((r) => r || caches.match("index.html"))));
  } else if (u.hostname === "cdn.jsdelivr.net") {
    e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request).then((n) => { const cp = n.clone(); caches.open(CACHE).then((c) => c.put(e.request, cp)); return n; })));
  }
});
