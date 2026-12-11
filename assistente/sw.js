// Assistente Comercial AP — guarda o app no aparelho para abrir com sinal fraco
const C="assistente-ap-v2";
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(["/assistente/","/assistente/index.html","/assistente/manifest.json","/assistente/icon.svg","/assistente/mic.js"])));self.skipWaiting()});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith("assistente-ap-")&&x!==C).map(x=>caches.delete(x)))));self.clients.claim()});
// Acrescenta na página o mic.js (pedido correto do microfone no app instalado)
const comMic=r=>{if(!r||!(r.headers.get("content-type")||"").includes("text/html"))return r;
 return r.text().then(t=>{if(!t.includes("/assistente/mic.js"))t=t.includes("</body>")?t.replace("</body>",'<script src="/assistente/mic.js" defer></script></body>'):t+'<script src="/assistente/mic.js" defer></script>';
  const h=new Headers(r.headers);h.delete("content-length");return new Response(t,{status:r.status,statusText:r.statusText,headers:h})})};
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);
 if(e.request.method!=="GET"||u.hostname.endsWith("supabase.co"))return;
 const nav=e.request.mode==="navigate"&&u.origin===location.origin;
 e.respondWith(fetch(e.request).then(r=>{if(r.ok&&u.origin===location.origin){const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp))}return nav?comMic(r):r}).catch(()=>caches.match(e.request).then(r=>r||caches.match("/assistente/index.html")).then(r=>nav?comMic(r):r)))});
