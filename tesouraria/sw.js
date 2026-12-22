// Tesouraria Prosseguir · abre sem internet. Os dados do banco nunca passam por este cache.
const V='tesouraria-v3.0.0';
const BASE=new URL('./',self.location).href;
const ARQ=['./','app.css','config.js','app1.js','app2.js','app3.js','app4.js','manifest.json','icon.svg','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil((async()=>{
  const c=await caches.open(V);await c.addAll(ARQ.map(a=>new Request(a,{cache:'reload'})));
  const h=await (await c.match('./')).text(); // guarda também as bibliotecas que a página usa
  await Promise.all([...h.matchAll(/<script [^>]*src="(https:\/\/cdn\.jsdelivr\.net[^"]+)"/g)].map(m=>c.add(new Request(m[1],{mode:'cors'})).catch(()=>{})));
  self.skipWaiting();
})())});
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('tesouraria-')&&k!==V)await caches.delete(k);await self.clients.claim()})()));
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);if(r.method!=='GET')return;
  const fonte=/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname),lib=u.hostname==='cdn.jsdelivr.net',meu=r.url.startsWith(BASE);
  if(!fonte&&!lib&&!meu)return;
  if(r.mode==='navigate'){e.respondWith((async()=>{
    const c=await caches.open(V);
    try{const n=await Promise.race([fetch(r),new Promise((_,x)=>setTimeout(()=>x(new Error('tempo')),5000))]);if(n.ok)c.put('./',n.clone());return n}
    catch(x){return (await c.match('./'))||Response.error()}})());return}
  e.respondWith((async()=>{const c=await caches.open(V);const g=await c.match(r);if(g)return g;const n=await fetch(r);if(n.ok)c.put(r,n.clone());return n})());
});
