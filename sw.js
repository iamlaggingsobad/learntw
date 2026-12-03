const C="learntw-v42",FONTS="learntw-fonts-1",F=["./","index.html","manifest.json","icon-192.png","icon-512.png","apple-touch-icon.png","favicon-64.png","favicon-192.png"];
const FONT_HOSTS=["fonts.googleapis.com","fonts.gstatic.com"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F)).catch(()=>{}));self.skipWaiting()});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x!==FONTS).map(x=>caches.delete(x)))));self.clients.claim()});
self.addEventListener("fetch",e=>{const r=e.request;if(r.method!=="GET")return;const u=new URL(r.url);
  /* web fonts: cache-first, kept across app updates so the app looks the same offline */
  if(FONT_HOSTS.includes(u.hostname)){e.respondWith(caches.open(FONTS).then(c=>c.match(r).then(x=>x||fetch(r).then(y=>{if(y.ok||y.type==="opaque")c.put(r,y.clone());return y}))).catch(()=>caches.match(r)));return}
  if(u.origin!==location.origin)return;
  if(r.mode==="navigate")e.respondWith(fetch(r).then(x=>{const y=x.clone();caches.open(C).then(c=>c.put("index.html",y));return x}).catch(()=>caches.match("index.html")));
  else e.respondWith(caches.match(r).then(x=>x||fetch(r)))});
