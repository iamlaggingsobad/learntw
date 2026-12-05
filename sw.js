/* LearnTW service worker: keeps the app working offline.
   Bump VERSION whenever an app file changes so phones pick up the new version.
   Bump LIBS only when a library in vendor/ or an icon changes: those are kept across app updates, so a release
   doesn't download them again. Bump FONTS only when fonts/ changes (after `npm run fonts`). */
const VERSION = "learntw-v1.7.0";
const LIBS = "learntw-libs-1";
const FONTS = "learntw-fonts-2";
/* the app itself: cached on install */
const CORE = ["./", "index.html", "manifest.json", "css/base.css", "css/controls.css", "css/home.css", "css/forms.css", "css/deck.css", "css/quiz.css", "css/stamps.css", "css/overlays.css", "css/type.css", "js/config.js", "js/errors.js", "js/core.js", "js/tones.js", "js/fsrs.js", "js/sfx.js", "js/db.js", "js/anki-import.js", "js/stats.js", "js/word-info.js", "js/home.js", "js/dialog.js", "js/stamps.js", "js/session-end.js", "js/answer-help.js", "js/session.js", "js/tone-drill.js", "js/measure-words.js", "js/quiz.js", "js/grading.js", "js/answer.js", "js/draw.js", "js/navigation.js", "js/settings.js", "js/settings-sheet.js", "js/save-file.js", "js/github-sync.js", "js/cloud.js", "js/changelog.js", "js/whats-new.js", "js/main.js", "data/deck-meta.json"];
/* icons, and the import and stroke-order libraries (so adding a deck works offline): cached on install, kept in LIBS */
const STATIC = ["icons/apple-touch-icon.png", "icons/favicon-192.png", "icons/favicon-64.png", "icons/icon-192.png", "icons/icon-512.png", "vendor/jszip.min.js", "vendor/fzstd.js", "vendor/sql-wasm.js", "vendor/sql-wasm-binary.js", "vendor/hanzi-writer.min.js"];
/* the fonts (self-hosted in fonts/): the style sheet and the Latin slices are cached on install, kept in FONTS. Hanzi
   slices are cached as they are used: all of them would be several MB, and a phone only needs the ones its decks use. */
const FONT_SET = ["fonts/fonts.css", "fonts/files/source-serif-4-latin.woff2", "fonts/files/source-serif-4-latin-ext.woff2", "fonts/files/source-sans-3-latin.woff2", "fonts/files/source-sans-3-latin-ext.woff2"];
/* how long to wait for the network before using the saved copy (a weak signal shouldn't stall the start) */
const NET_WAIT = 3000;

/* "reload" skips the browser's HTTP cache, which GitHub Pages lets keep a file for 10 minutes: without it a new
   version could save copies of the old files. */
const fresh = u => new Request(u, { cache: "reload" });

/* fills a cache that is kept across app updates: files already in it are skipped; a file that fails to download keeps
   the copy an older version saved, if any (offline: importing still works, the fonts still show) */
async function fill(name, list) {
  const c = await caches.open(name);
  await Promise.all(list.map(async u => {
    if (await c.match(u)) {
      return;
    }
    try {
      const x = await fetch(fresh(u));
      if (x.ok) {
        await c.put(u, x);
        return;
      }
    }
    catch (e) {
    }
    const old = await caches.match(u);
    if (old) {
      await c.put(u, old);
    }
  }));
}

/* If the app's own files can't all be downloaded (a weak connection), the install fails and the working version
   stays. Libraries, icons and fonts never fail the install. */
async function install() {
  const had = await caches.has(VERSION);
  const app = await caches.open(VERSION);
  try {
    await app.addAll(CORE.map(fresh));
  }
  catch (e) {
    /* a half-saved new version would sit in storage until the next update */
    if (!had) {
      await caches.delete(VERSION);
    }
    throw e;
  }
  await fill(LIBS, STATIC);
  await fill(FONTS, FONT_SET);
}
self.addEventListener("install", e => {
  e.waitUntil(install().then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  const keep = [VERSION, LIBS, FONTS];
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => !keep.includes(x)).map(x => caches.delete(x)))));
  self.clients.claim();
});

/* The page's own memory cache keeps scripts and styles it has loaded, and uses them again without asking the service
   worker while they are fresh (GitHub Pages says 10 minutes). After an update, a reload could then pair the new page
   with old scripts (v1.6.1: no What's new note). Marked no-cache, they always come back through the service worker. */
function noCache(x) {
  if (x.type === "error") {
    return x;
  }
  const h = new Headers(x.headers);
  h.set("Cache-Control", "no-cache");
  return new Response(x.body, { status: x.status, statusText: x.statusText, headers: h });
}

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
        ok(noCache(x));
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
  if (u.origin !== location.origin) {
    return;
  }
  /* fonts: cache first, kept across app updates; a hanzi slice is kept once it loads */
  if (/\/fonts\//.test(u.pathname)) {
    e.respondWith(caches.open(FONTS).then(c => c.match(r).then(x => x || fetch(r).then(y => {
      if (y.ok) {
        c.put(r, y.clone());
      }
      return y;
    }))));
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
