// Assistente Comercial AP — guarda o app no aparelho para abrir na hora, com ou sem sinal (v5)
// v5: abre SEMPRE com a cópia guardada (sem esperar a internet) e atualiza por trás;
//     quando chega versão nova, avisa a página ("Nova versão pronta — tocar para atualizar").
//     Guarda também os ícones PNG da loja.
// v4: guarda também o fichas.json do catálogo (pneus e bandas).
// Guarda as bibliotecas do PDF (jsPDF) e a fonte, para gerar cotação e ficha em PDF sem internet.
const C="assistente-ap-v5",IDX="/assistente/index.html";
const LIBS=["https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js","https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.5.31/jspdf.plugin.autotable.min.js"];
const FORA=/^https:\/\/(cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)\//;
const BASE=["/assistente/",IDX,"/assistente/manifest.json","/assistente/icon.svg","/assistente/icon-192.png","/assistente/icon-512.webp","/assistente/apple-touch-icon.png","/assistente/mic.js","/assistente/catalogo/fichas.json"];
let NOVA=false;
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(BASE).then(()=>Promise.all(LIBS.map(u=>c.add(new Request(u,{mode:"cors"})).catch(()=>{}))))));self.skipWaiting()});
// ao trocar de versão do sw, aproveita o que já estava guardado (fotos do catálogo etc.) e apaga as caixas antigas
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(async k=>{const velhas=k.filter(x=>x.startsWith("assistente-ap-")&&x!==C);const nova=await caches.open(C);
 for(const v of velhas){const cv=await caches.open(v);for(const r of await cv.keys()){if(!(await nova.match(r))){const x=await cv.match(r);if(x)await nova.put(r,x)}}await caches.delete(v)}}));self.clients.claim()});
// Acrescenta na página o mic.js (pedido correto do microfone no app instalado)
const comMic=r=>{if(!r||!(r.headers.get("content-type")||"").includes("text/html"))return r;
 return r.text().then(t=>{if(!t.includes("/assistente/mic.js"))t=t.includes("</body>")?t.replace("</body>",'<script src="/assistente/mic.js" defer></script></body>'):t+'<script src="/assistente/mic.js" defer></script>';
  const h=new Headers(r.headers);h.delete("content-length");return new Response(t,{status:r.status,statusText:r.statusText,headers:h})})};
const guarda=(req,r)=>{if(r&&(r.ok||r.type==="opaque")){const cp=r.clone();caches.open(C).then(c=>c.put(req,cp))}return r};
const avisa=()=>{NOVA=true;self.clients.matchAll({type:"window"}).then(cs=>cs.forEach(c=>c.postMessage({tipo:"nova"})))};
// página: busca o app na internet; se mudou, guarda e avisa
const paginaDaRede=req=>fetch(req,{cache:"no-store"}).then(async r=>{if(!r||!r.ok)return r;const c=await caches.open(C),velha=await c.match(IDX),t=await r.clone().text();
 if(velha){const tv=await velha.text();if(tv!==t)avisa()}
 const h={"content-type":"text/html; charset=utf-8"};await c.put(IDX,new Response(t,{status:200,headers:h}));await c.put("/assistente/",new Response(t,{status:200,headers:h}));return r});
self.addEventListener("message",e=>{if(e.data&&e.data.tipo==="tem-nova"&&NOVA&&e.source)e.source.postMessage({tipo:"nova"})});
self.addEventListener("fetch",e=>{const req=e.request,u=new URL(req.url);
 if(req.method!=="GET"||u.hostname.endsWith("supabase.co"))return;
 // bibliotecas e fonte: usa a guardada; se não tiver, busca e guarda
 if(FORA.test(req.url)){e.respondWith(caches.match(req).then(r=>r||fetch(req).then(x=>guarda(req,x))));return}
 if(u.origin!==location.origin)return;
 if(req.mode==="navigate"){NOVA=false;
  const rede=paginaDaRede(req);
  e.respondWith(caches.match(IDX).then(r=>r||rede).then(comMic));
  e.waitUntil(rede.catch(()=>{}));return}
 // demais arquivos do app: guardado primeiro; atualiza por trás
 const rede=fetch(req).then(r=>guarda(req,r));
 e.respondWith(caches.match(req).then(r=>r||rede));
 e.waitUntil(rede.catch(()=>{}))});
