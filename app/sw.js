/* Offline fallback only (2026-11-26 CT, NFL). Network first for everything on this site so a newly published
   week always shows; the cache is used only when the network is unavailable. board.json and /android/ are never cached; nfl-board-remote (a newer board fetched from GitHub) is kept. */
const CACHE='simulator-nfl-web-0.7.13-w12-11271610';
const PRECACHE=['./','./index.html','./style.css','./app.js','./sim-worker.js','./data.json','./model.json','./manifest.webmanifest','./icon-192.png','./icon-512.png','./favicon.png','./sw-register.js'];
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(c=>Promise.all(PRECACHE.map(u=>fetch(u,{cache:'no-store'}).then(r=>r.ok&&c.put(u,r)).catch(()=>{})))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE&&k!=='nfl-board-remote').map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET')return;
  const url=new URL(req.url);
  if(url.origin!==location.origin)return;            // live APIs: network only
  if(url.pathname.indexOf('/android/')===0)return;   // latest.json + APK: always network
  if(/\/board\.json$/.test(url.pathname))return;     // weekly board manifest: always network
  const key=url.origin+url.pathname;                 // ignore ?v= cache-busters for the offline copy
  event.respondWith(
    fetch(req,{cache:'no-store'}).then(res=>{
      if(res&&res.ok){const copy=res.clone();caches.open(CACHE).then(c=>c.put(key,copy));}
      return res;
    }).catch(()=>caches.match(key).then(c=>c||caches.match(req)).then(c=>c||(req.mode==='navigate'?caches.match(url.origin+'/index.html'):undefined)).then(c=>c||Response.error()))
  );
});
