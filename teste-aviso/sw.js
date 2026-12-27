// Recebe o aviso com o app fechado, mostra na tela e anota a hora para a página conferir.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("push", e => e.waitUntil((async () => {
  let d = {}; try { d = e.data.json(); } catch (x) {}
  const abertas = (await self.clients.matchAll({ type: "window", includeUncontrolled: true })).filter(c => c.url.includes("/teste-aviso/"));
  const r = { em: Date.now(), fechado: !abertas.length, visivel: abertas.some(c => c.visibilityState === "visible") };
  await self.registration.showNotification(d.titulo || "Aviso de teste", { body: d.texto || "", tag: d.marca || "teste", renotify: true, requireInteraction: true,
    icon: "/assistente/icon-192.png", vibrate: [500, 150, 500, 150, 900] });
  const c = await caches.open("teste-aviso"); await c.put("/teste-aviso/ultimo", new Response(JSON.stringify(r)));
  abertas.forEach(c => c.postMessage("chegou"));
})()));
self.addEventListener("notificationclick", e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: "window" }).then(a => { const c = a.find(c => c.url.includes("/teste-aviso/")); return c ? c.focus() : self.clients.openWindow("/teste-aviso/"); })); });
