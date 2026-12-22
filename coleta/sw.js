// App de Coleta desativado (21/12/2026): apaga a cópia guardada e se desliga; a página mostra o aviso "Este app mudou".
self.addEventListener("install",()=>self.skipWaiting());
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.indexOf("ap-coleta")===0).map(n=>caches.delete(n)))).then(()=>self.registration.unregister()).then(()=>self.clients.matchAll()).then(cs=>cs.forEach(c=>c.navigate(c.url)))));
