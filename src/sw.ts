/* LearnTW service worker: keeps the app working offline.
   VERSION, CORE and STATIC are filled in by the build (scripts/build.mjs) from what it built: VERSION from app-version
   in index.html, so a new version is a new cache; CORE and STATIC from the files themselves, so no file is ever missing.
   Bump LIBS only when a library in vendor/, an icon or a sound in sounds/ changes: those are kept across app updates, so a release
   doesn't download them again. Bump FONTS only when fonts/ changes (after `npm run fonts`). */
/* TypeScript's lib types `self` as any kind of worker; this file only ever runs as a service worker */
interface WorkerGlobalScope {
  readonly clients: Clients;
  skipWaiting(): Promise<void>;
  addEventListener<K extends keyof ServiceWorkerGlobalScopeEventMap>(type: K, listener: (this: ServiceWorkerGlobalScope, ev: ServiceWorkerGlobalScopeEventMap[K]) => unknown): void;
}
declare const VERSION: string; /* "learntw-v1.2.3" */
const LIBS = "learntw-libs-5";
const FONTS = "learntw-fonts-3";
/* the app itself (index.html, its styles and scripts, data/): cached on install */
declare const CORE: string[];
/* icons, the stamp sounds, and the import and stroke-order libraries (so adding a deck works offline): cached on install, kept in LIBS */
declare const STATIC: string[];
/* the fonts (self-hosted in fonts/): the style sheet and the Latin slices are cached on install, kept in FONTS. Hanzi
   slices are cached as they are used: all of them would be several MB, and a phone only needs the ones its decks use. */
const FONT_SET = ["fonts/fonts.css", "fonts/files/source-serif-4-latin.woff2", "fonts/files/source-serif-4-latin-ext.woff2", "fonts/files/source-sans-3-latin.woff2", "fonts/files/source-sans-3-latin-ext.woff2"];
/* how long to wait for the network before using the saved copy (a weak signal shouldn't stall the start) */
const NET_WAIT = 3000;

/* "reload" skips the browser's HTTP cache, which may keep a file for a while (GitHub Pages, the old address, says 10
   minutes): without it a new version could save copies of the old files. */
const fresh = (u: string) => new Request(u, { cache: "reload" });

/* fills a cache that is kept across app updates: files already in it are skipped; a file that fails to download keeps
   the copy an older version saved, if any (offline: importing still works, the fonts still show) */
async function fill(name: string, list: string[]): Promise<void> {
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
async function install(): Promise<void> {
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
self.addEventListener("install", (e: ExtendableEvent) => {
  e.waitUntil(install().then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e: ExtendableEvent) => {
  const keep = [VERSION, LIBS, FONTS];
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => !keep.includes(x)).map(x => caches.delete(x)))));
  self.clients.claim();
});

/* The page's own memory cache keeps scripts and styles it has loaded, and uses them again without asking the service
   worker while they are fresh (GitHub Pages said 10 minutes). After an update, a reload could then pair the new page
   with old scripts (v1.6.1: no What's new note). Marked no-cache, they always come back through the service worker. */
function noCache(x: Response): Response {
  if (x.type === "error") {
    return x;
  }
  const h = new Headers(x.headers);
  h.set("Cache-Control", "no-cache");
  return new Response(x.body, { status: x.status, statusText: x.statusText, headers: h });
}

/* the page, scripts and styles: from the network so updates show up, saved for offline use. If the network
   hasn't answered within NET_WAIT, the saved copy is used and the download still finishes in the background. */
function networkFirst(e: FetchEvent, r: Request): Promise<Response> {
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
  return new Promise<Response>(ok => {
    let done = false;
    const finish = (x: Response | undefined) => {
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

self.addEventListener("fetch", (e: FetchEvent) => {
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
