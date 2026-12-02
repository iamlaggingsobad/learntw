const C="typein-v5",F=["./","index.html","manifest.json","icon-192.png","icon-512.png","lib/jszip.min.js","lib/fzstd.js","lib/sql-wasm.js","lib/sql-wasm.wasm"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F)));self.skipWaiting()});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))));self.clients.claim()});
self.addEventListener("fetch",e=>{const r=e.request;if(r.method!=="GET")return;
  if(r.mode==="navigate")e.respondWith(fetch(r).then(x=>{const y=x.clone();caches.open(C).then(c=>c.put("index.html",y));return x}).catch(()=>caches.match("index.html")));
  else e.respondWith(caches.match(r).then(x=>x||fetch(r)))});
