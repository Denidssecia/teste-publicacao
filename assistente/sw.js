// Assistente Comercial AP — guarda o app no aparelho para abrir na hora, com ou sem sinal (v7)
// v7: manda a etiqueta (ETag) da cópia guardada; se o app não mudou, o servidor responde 304 e nada é baixado.
// v6: o microfone agora está dentro do index.html; não acrescenta mais o mic.js na página.
// v5: abre SEMPRE com a cópia guardada (sem esperar a internet) e atualiza por trás;
//     quando chega versão nova, avisa a página ("Nova versão pronta — tocar para atualizar").
//     Guarda também os ícones PNG da loja.
// v4: guarda também o fichas.json do catálogo (pneus e bandas).
// Guarda as bibliotecas do PDF (jsPDF) e a fonte, para gerar cotação e ficha em PDF sem internet.
const C="assistente-ap-v7",IDX="/assistente/index.html";
const LIBS=["https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js","https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.5.31/jspdf.plugin.autotable.min.js"];
const FORA=/^https:\/\/(cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)\//;
const BASE=["/assistente/",IDX,"/assistente/manifest.json","/assistente/icon.svg","/assistente/icon-192.png","/assistente/icon-512.webp","/assistente/apple-touch-icon.png","/assistente/catalogo/fichas.json"];
let NOVA=false;
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(BASE.map(u=>new Request(u,{cache:"reload"}))).then(()=>Promise.all(LIBS.map(u=>c.add(new Request(u,{mode:"cors"})).catch(()=>{}))))));self.skipWaiting()});
// ao trocar de versão do sw, aproveita o que já estava guardado (fotos do catálogo etc.) e apaga as caixas antigas
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(async k=>{const velhas=k.filter(x=>x.startsWith("assistente-ap-")&&x!==C);const nova=await caches.open(C);
 for(const v of velhas){const cv=await caches.open(v);for(const r of await cv.keys()){if(!r.url.endsWith("/mic.js")&&!(await nova.match(r))){const x=await cv.match(r);if(x)await nova.put(r,x)}}await caches.delete(v)}}));self.clients.claim()});
const guarda=(req,r)=>{if(r&&(r.ok||r.type==="opaque")){const cp=r.clone();caches.open(C).then(c=>c.put(req,cp))}return r};
const avisa=()=>{NOVA=true;self.clients.matchAll({type:"window"}).then(cs=>cs.forEach(c=>c.postMessage({tipo:"nova"})))};
// página: busca o app na internet; se mudou, guarda e avisa
const paginaDaRede=async req=>{const c=await caches.open(C),velha=await c.match(IDX),et=velha&&velha.headers.get("etag");
 const r=await fetch(req,{cache:"no-store",headers:et?{"If-None-Match":et}:{}});if(!r||!r.ok)return r;const t=await r.clone().text();
 const ant=await c.match(IDX);if(ant&&await ant.text()!==t)avisa(); // relê: outra aba pode ter guardado enquanto baixava
 const h={"content-type":"text/html; charset=utf-8"},e=r.headers.get("etag");if(e)h.etag=e;await c.put(IDX,new Response(t,{status:200,headers:h}));await c.put("/assistente/",new Response(t,{status:200,headers:h}));return r};
self.addEventListener("message",e=>{if(e.data&&e.data.tipo==="tem-nova"&&NOVA&&e.source)e.source.postMessage({tipo:"nova"})});
self.addEventListener("fetch",e=>{const req=e.request,u=new URL(req.url);
 if(req.method!=="GET"||u.hostname.endsWith("supabase.co"))return;
 // bibliotecas e fonte: usa a guardada; se não tiver, busca e guarda
 if(FORA.test(req.url)){e.respondWith(caches.match(req).then(r=>r||fetch(req).then(x=>guarda(req,x))));return}
 if(u.origin!==location.origin)return;
 if(req.mode==="navigate"){NOVA=false;
  const rede=paginaDaRede(req);
  e.respondWith(caches.match(IDX).then(r=>r||rede.then(x=>x.status===304?caches.match(IDX):x)));
  e.waitUntil(rede.catch(()=>{}));return}
 // demais arquivos do app: guardado primeiro; atualiza por trás
 const rede=fetch(req).then(r=>guarda(req,r));
 e.respondWith(caches.match(req).then(r=>r||rede));
 e.waitUntil(rede.catch(()=>{}))});
// v22.29: aviso da coleta com o app fechado. Com o app na tela, o aviso vem mudo e o próprio app toca o som.
const RZ="/assistente/",doApp=async()=>(await self.clients.matchAll({type:"window",includeUncontrolled:true})).filter(c=>new URL(c.url).pathname.startsWith(RZ));
self.addEventListener("push",e=>e.waitUntil((async()=>{let d={};try{d=e.data.json()}catch(x){}
 const vis=(await doApp()).filter(c=>c.visibilityState==="visible");vis.forEach(c=>c.postMessage({tipo:"aviso",titulo:d.titulo||"",texto:d.texto||""}));
 await self.registration.showNotification(d.titulo||"Novidade na coleta",{body:d.texto||"Toque para ver.",tag:d.marca||"coleta",renotify:!vis.length,silent:!!vis.length,requireInteraction:!vis.length,data:{id:d.id||""},icon:RZ+"icon-192.png",...(vis.length?{}:{vibrate:[500,150,500,150,900]})})})()));
self.addEventListener("notificationclick",e=>{e.notification.close();const id=(e.notification.data||{}).id;e.waitUntil(doApp().then(a=>{const c=a[0];if(!c)return self.clients.openWindow(RZ+(id?"?pedido="+encodeURIComponent(id):""));if(id)c.postMessage({tipo:"abre",id});return c.focus()}))});
