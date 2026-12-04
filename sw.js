/* LearnTW service worker: keeps the app working offline.
   Bump VERSION whenever an app file changes so phones pick up the new version.
   Bump LIBS only when a library in vendor/ or an icon changes: those are kept across app updates, so a release
   doesn't download them again. */
const VERSION = "learntw-v72";
const LIBS = "learntw-libs-1";
const FONTS = "learntw-fonts-1";
/* the app itself: cached on install */
const CORE = ["./", "index.html", "manifest.json", "css/base.css", "css/controls.css", "css/home.css", "css/forms.css", "css/deck.css", "css/quiz.css", "css/stamps.css", "css/overlays.css", "css/type.css", "js/config.js", "js/core.js", "js/tones.js", "js/fsrs.js", "js/sfx.js", "js/db.js", "js/anki-import.js", "js/stats.js", "js/home.js", "js/dialog.js", "js/stamps.js", "js/session-end.js", "js/answer-help.js", "js/session.js", "js/tone-drill.js", "js/quiz.js", "js/grading.js", "js/answer.js", "js/navigation.js", "js/settings.js", "js/settings-sheet.js", "js/save-file.js", "js/github-sync.js", "js/cloud.js", "js/main.js"];
/* icons, and the import and stroke-order libraries (so adding a deck works offline): cached on install, kept in LIBS */
const STATIC = ["icons/apple-touch-icon.png", "icons/favicon-192.png", "icons/favicon-64.png", "icons/icon-192.png", "icons/icon-512.png", "vendor/jszip.min.js", "vendor/fzstd.js", "vendor/sql-wasm.js", "vendor/sql-wasm-binary.js", "vendor/hanzi-writer.min.js"];
const FONT_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];
/* how long to wait for the network before using the saved copy (a weak signal shouldn't stall the start) */
const NET_WAIT = 3000;

/* "reload" skips the browser's HTTP cache, which GitHub Pages lets keep a file for 10 minutes: without it a new
   version could save copies of the old files. */
const fresh = u => new Request(u, { cache: "reload" });

/* If the app's own files can't all be downloaded (a weak connection), the install fails and the working version
   stays. A library or icon that fails to download keeps the copy an older version saved, if any. */
async function install() {
  const app = await caches.open(VERSION);
  await app.addAll(CORE.map(fresh));
  const lib = await caches.open(LIBS);
  await Promise.all(STATIC.map(async u => {
    if (await lib.match(u)) {
      return;
    }
    try {
      const x = await fetch(fresh(u));
      if (x.ok) {
        await lib.put(u, x);
        return;
      }
    }
    catch (e) {
    }
    /* offline: keep the copy an older version saved, so importing still works */
    const old = await caches.match(u);
    if (old) {
      await lib.put(u, old);
    }
  }));
}
self.addEventListener("install", e => {
  e.waitUntil(install().then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  const keep = [VERSION, LIBS, FONTS];
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => !keep.includes(x)).map(x => caches.delete(x)))));
  self.clients.claim();
});

/* the page, scripts and styles: from the network so updates show up, saved for offline use. If the network
   hasn't answered within NET_WAIT, the saved copy is used and the download still finishes in the background. */
function networkFirst(e, r) {
  const key = r.mode === "navigate" ? "index.html" : r;
  const net = fetch(r, { cache: "no-cache" }).then(x => {
    if (x.ok) {
      const y = x.clone();
      caches.open(VERSION).then(c => c.put(key, y));
    }
    return x;
  });
  e.waitUntil(net.catch(() => {
  }));
  return new Promise(ok => {
    let done = false;
    const finish = x => {
      if (!done && x) {
        done = true;
        clearTimeout(t);
        ok(x);
      }
    };
    const t = setTimeout(() => caches.match(key).then(finish), NET_WAIT);
    net.then(finish).catch(() => caches.match(key).then(x => finish(x || Response.error())));
  });
}

self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET") {
    return;
  }
  const u = new URL(r.url);
  /* web fonts: cache first, kept across app updates */
  if (FONT_HOSTS.includes(u.hostname)) {
    e.respondWith(caches.open(FONTS).then(c => c.match(r).then(x => x || fetch(r).then(y => {
      if (y.ok || y.type === "opaque") {
        c.put(r, y.clone());
      }
      return y;
    }))).catch(() => caches.match(r)));
    return;
  }
  if (u.origin !== location.origin) {
    return;
  }
  const lib = /\/(vendor|icons)\//.test(u.pathname);
  if (r.mode === "navigate" || (/\.(js|css|json)$/.test(u.pathname) && !lib)) {
    e.respondWith(networkFirst(e, r));
    return;
  }
  /* everything else (icons, libraries): cache first; one that wasn't cached yet is kept once it loads */
  e.respondWith(caches.match(r).then(x => x || fetch(r).then(y => {
    if (y.ok && lib) {
      const z = y.clone();
      caches.open(LIBS).then(c => c.put(r, z));
    }
    return y;
  })));
});
