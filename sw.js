/* LearnTW service worker: keeps the app working offline.
   Bump VERSION whenever any file changes so phones pick up the new version. */
const VERSION="learntw-v67",FONTS="learntw-fonts-1";
/* the app itself: cached on install */
const CORE=["./", "index.html", "manifest.json", "css/base.css", "css/controls.css", "css/home.css", "css/forms.css", "css/deck.css", "css/quiz.css", "css/stamps.css", "css/overlays.css", "css/type.css", "js/config.js", "js/core.js", "js/tones.js", "js/fsrs.js", "js/sfx.js", "js/db.js", "js/anki-import.js", "js/stats.js", "js/home.js", "js/dialog.js", "js/stamps.js", "js/session-end.js", "js/answer-help.js", "js/session.js", "js/tone-drill.js", "js/quiz.js", "js/grading.js", "js/answer.js", "js/navigation.js", "js/settings.js","js/settings-sheet.js", "js/save-file.js", "js/github-sync.js", "js/cloud.js", "js/main.js", "icons/apple-touch-icon.png", "icons/favicon-192.png", "icons/favicon-64.png", "icons/icon-192.png", "icons/icon-512.png"];
/* import and stroke-order libraries: cached on install too, so adding a deck works offline */
const LAZY=["vendor/jszip.min.js", "vendor/fzstd.js", "vendor/sql-wasm.js", "vendor/sql-wasm-binary.js", "vendor/hanzi-writer.min.js"];
const FONT_HOSTS=["fonts.googleapis.com","fonts.gstatic.com"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(VERSION).then(c=>c.addAll(CORE).then(()=>c.addAll(LAZY).catch(()=>{}))).catch(()=>{}));self.skipWaiting()});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==VERSION&&x!==FONTS).map(x=>caches.delete(x)))));self.clients.claim()});
self.addEventListener("fetch",e=>{const r=e.request;if(r.method!=="GET")return;const u=new URL(r.url);
  /* web fonts: cache-first, kept across app updates */
  if(FONT_HOSTS.includes(u.hostname)){e.respondWith(caches.open(FONTS).then(c=>c.match(r).then(x=>x||fetch(r).then(y=>{if(y.ok||y.type==="opaque")c.put(r,y.clone());return y}))).catch(()=>caches.match(r)));return}
  if(u.origin!==location.origin)return;
  /* the page, scripts and styles: network first so updates show up, cache when offline */
  const fresh=r.mode==="navigate"||/\.(js|css|json)$/.test(u.pathname)&&!u.pathname.includes("/vendor/");
  if(fresh)e.respondWith(fetch(r,{cache:"no-cache"}).then(x=>{if(x.ok){const y=x.clone();caches.open(VERSION).then(c=>c.put(r.mode==="navigate"?"index.html":r,y))}return x}).catch(()=>caches.match(r.mode==="navigate"?"index.html":r)));
  else e.respondWith(caches.match(r).then(x=>x||fetch(r)))});
