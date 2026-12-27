// Service worker — guarda o app no aparelho para abrir mesmo com internet fraca.
// Ao publicar versão nova, troque o número abaixo (ap-pneus-v3 → v2...).
const CACHE = "ap-pneus-v11";
const ARQUIVOS = ["./", "index.html", "style.css", "config.js", "regras.js", "voz.js", "lanca.js", "frota.js", "insp.js", "rel.js", "guia.js", "api.js", "app.js", "manifest.webmanifest",
  "../coleta/icons/icon.svg", "../coleta/icons/logo-cor.svg", "logo-branco.png",
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(ARQUIVOS.map((u) => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("ap-pneus-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.hostname.endsWith("supabase.co")) return; // dados sempre ao vivo
  if (u.origin === self.location.origin) {
    e.respondWith(fetch(e.request).then((r) => { const cp = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, cp)); return r; })
      .catch(() => caches.match(e.request).then((r) => r || caches.match("index.html"))));
  } else if (u.hostname === "cdn.jsdelivr.net" || u.hostname.endsWith("gstatic.com") || u.hostname === "fonts.googleapis.com") {
    e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request).then((n) => { const cp = n.clone(); caches.open(CACHE).then((c) => c.put(e.request, cp)); return n; })));
  }
});
