// Assistente Comercial AP — guarda o app no aparelho para abrir rápido com sinal fraco ou sem sinal (v4)
// v4: guarda também o fichas.json do catálogo (pneus e bandas).
// v3: espera a internet no máximo 3 segundos; depois abre com a cópia guardada e atualiza por trás.
// Guarda também as bibliotecas do PDF (jsPDF) e a fonte, para gerar cotação e ficha em PDF sem internet.
const C="assistente-ap-v4";
const LIBS=["https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js","https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.5.31/jspdf.plugin.autotable.min.js"];
const FORA=/^https:\/\/(cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)\//;
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(["/assistente/","/assistente/index.html","/assistente/manifest.json","/assistente/icon.svg","/assistente/mic.js","/assistente/catalogo/fichas.json"]).then(()=>Promise.all(LIBS.map(u=>c.add(new Request(u,{mode:"cors"})).catch(()=>{}))))));self.skipWaiting()});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith("assistente-ap-")&&x!==C).map(x=>caches.delete(x)))));self.clients.claim()});
// Acrescenta na página o mic.js (pedido correto do microfone no app instalado)
const comMic=r=>{if(!r||!(r.headers.get("content-type")||"").includes("text/html"))return r;
 return r.text().then(t=>{if(!t.includes("/assistente/mic.js"))t=t.includes("</body>")?t.replace("</body>",'<script src="/assistente/mic.js" defer></script></body>'):t+'<script src="/assistente/mic.js" defer></script>';
  const h=new Headers(r.headers);h.delete("content-length");return new Response(t,{status:r.status,statusText:r.statusText,headers:h})})};
const guarda=(req,r)=>{if(r&&(r.ok||r.type==="opaque")){const cp=r.clone();caches.open(C).then(c=>c.put(req,cp))}return r};
self.addEventListener("fetch",e=>{const req=e.request,u=new URL(req.url);
 if(req.method!=="GET"||u.hostname.endsWith("supabase.co"))return;
 // bibliotecas e fonte: usa a guardada; se não tiver, busca e guarda
 if(FORA.test(req.url)){e.respondWith(caches.match(req).then(r=>r||fetch(req).then(x=>guarda(req,x))));return}
 if(u.origin!==location.origin)return;
 const nav=req.mode==="navigate";
 const daRede=fetch(req).then(r=>guarda(req,r));
 const guardada=()=>caches.match(req).then(r=>r||(nav?caches.match("/assistente/index.html"):null));
 const prazo=new Promise(ok=>setTimeout(ok,3000)).then(guardada);
 e.respondWith(Promise.race([daRede.catch(()=>guardada()),prazo.then(r=>r||daRede)]).then(r=>r||daRede).then(r=>nav?comMic(r):r));
 e.waitUntil(daRede.catch(()=>{}))});
