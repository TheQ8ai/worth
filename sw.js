/* Worth. offline copy. Page: network first (4 s), saved copy when offline. Icons and fonts: saved copy first.
   The visitor counter is never touched here. Bump CACHE when a cached file changes without a new ?v=. */
const CACHE='worth-v1';
const SHELL=['./','manifest.webmanifest?v=2','favicon.png?v=2','favicon-48.png?v=2','apple-touch-icon.png?v=2','icon-192.png?v=2'];
const FONT=/^https:\/\/fonts\.(googleapis|gstatic)\.com\//;

self.addEventListener('install',e=>{
  e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('worth-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
/* fonts load before the first visit is under control, so the page sends their addresses once */
self.addEventListener('message',e=>{
  const list=((e.data&&e.data.fonts)||[]).filter(u=>FONT.test(u));
  e.waitUntil(caches.open(CACHE).then(c=>Promise.all(list.map(u=>c.match(u).then(hit=>hit||
    fetch(u,{mode:'cors'}).then(r=>{if(r.ok) return c.put(u,r);}).catch(()=>{}))))));
});

async function page(e){
  const c=await caches.open(CACHE);
  const net=fetch(e.request).then(r=>{ if(r.ok) e.waitUntil(c.put('./',r.clone())); return r; });
  net.catch(()=>{});
  const slow=new Promise(res=>setTimeout(res,4000)).then(()=>c.match('./')).then(r=>r||net);
  try{ return await Promise.race([net,slow]); }
  catch(err){ const r=await c.match('./'); if(r) return r; throw err; }
}
async function asset(e){
  const c=await caches.open(CACHE), hit=await c.match(e.request); if(hit) return hit;
  const r=await fetch(e.request); if(r.ok||r.type==='opaque') e.waitUntil(c.put(e.request,r.clone())); return r;
}
self.addEventListener('fetch',e=>{
  const q=e.request; if(q.method!=='GET') return;
  const u=new URL(q.url);
  if(q.mode==='navigate'){ if(u.origin===location.origin) e.respondWith(page(e)); }
  else if(FONT.test(q.url)||(u.origin===location.origin&&/\.(png|webmanifest)$/.test(u.pathname)&&!/\/og\.png$/.test(u.pathname))) e.respondWith(asset(e));
});
