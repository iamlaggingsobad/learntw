/* LearnTW · IndexedDB storage, and remembering renames and deletes */

/* ---------- storage (IndexedDB) ---------- */
/* Raise DB_VERSION to add a store. Upgrades only create the stores that are missing: creating one that already exists
   throws, which would abort the upgrade and leave the app unable to open its storage at all. */
const DB_VERSION = 2;
/* v2 added "revs", the review log (see revAdd below) */
const STORES = ["decks", "media", "prog", "log", "revs"];
/* indexes, made the same way (only when missing). revs: "q" holds only the answers still to sync (an index skips
   records without the field), "t" lists answers in time order. */
const INDEXES = { revs: ["q", "t"] };
const dbp = new Promise((res, rej) => {
  try {
    const r = indexedDB.open("typein-practice", DB_VERSION);
    r.onupgradeneeded = () => {
      const d = r.result;
      for (const s of STORES) {
        if (!d.objectStoreNames.contains(s)) {
          d.createObjectStore(s, { keyPath: "id" });
        }
      }
      for (const s in INDEXES) {
        const o = r.transaction.objectStore(s);
        for (const ix of INDEXES[s]) {
          if (!o.indexNames.contains(ix)) {
            o.createIndex(ix, ix);
          }
        }
      }
    };
    r.onsuccess = () => {
      const d = r.result;
      /* a newer version opened in another tab wants to upgrade: let it, instead of blocking it until this tab closes */
      d.onversionchange = () => {
        d.close();
        warn("LearnTW was updated in another tab. Reload this page to keep saving.");
      };
      res(d);
    };
    r.onerror = () => rej(r.error);
  }
  catch (e) {
    rej(e);
  }
});
const tx = async (s, m, f) => {
  const d = await dbp;
  return new Promise((res, rej) => {
    const t = d.transaction(s, m);
    const q = f(t.objectStore(s));
    t.oncomplete = () => res(q && q.result);
    t.onerror = () => rej(t.error || new Error("the browser refused the save"));
    t.onabort = () => rej(t.error || new Error("the browser cancelled the save"));
  });
};
const warn = m => {
  const w = $("warn");
  w.textContent = "⚠ " + m;
  w.classList.remove("hid");
};
$("warn").onclick = () => $("warn").classList.add("hid");
const saveFail = e => warn("Couldn’t save your progress (" + ((e && e.message) || e) + "). Use Export progress to keep a copy, and check the browser’s storage is not full or blocked.");
const dbGet = (s, k) => tx(s, "readonly", o => o.get(k));
const dbAll = s => tx(s, "readonly", o => o.getAll());
const dbPut = (s, v) => tx(s, "readwrite", o => o.put(v));
const dbDel = (s, k) => tx(s, "readwrite", o => o.delete(k));
dbp.then(() => navigator.storage && navigator.storage.persist && navigator.storage.persist()).catch(() => {
});
const dbKeys = s => tx(s, "readonly", o => o.getAllKeys());
const kk = k => k.h + "|" + k.p + "|" + k.e;

/* a day's answer count changes: the total, and this device's own share (synced devices add their shares together) */

function logAdd(l, dn, dok) {
  if (l.mn == null) {
    l.mn = Math.max(0, l.n - (l.xn || 0));
    l.mok = Math.max(0, l.ok - (l.xok || 0));
  }
  l.n = Math.max(0, l.n + dn);
  l.ok = Math.max(0, l.ok + dok);
  l.mn = Math.max(0, l.mn + dn);
  l.mok = Math.max(0, l.mok + dok);
  return l;
}
/* change a day's counts inside one transaction: answers are saved without waiting for each other, and two saves that
   both read the count before either wrote it would lose one answer. onlyIfThere: leave a missing day missing (undo) */
const logEdit = (id, f) => tx("log", "readwrite", o => {
  const g = o.get(id);
  g.onsuccess = () => {
    const l = f(g.result);
    if (l) {
      o.put(l);
    }
  };
});
const logBump = (id, dn, dok, onlyIfThere) => logEdit(id, l => (l || !onlyIfThere) ? logAdd(l || { id, n: 0, ok: 0 }, dn, dok) : null);
const putMany = (s, a) => tx(s, "readwrite", o => {
  a.forEach(v => o.put(v));
});

/* ---------- the review log: one record per answer, never rewritten by sync ----------
   {id, deck, card, mode, t, g, v, ms, el, S0, D0, S, D, iv, x, q, sy}
   id    made on this device, unique across devices; sync and backups match answers by it
   deck  the deck's sync key (deckKey), card its key (kk), mode the quiz mode (as in prog.m)
   t     when it was answered; g the grade: 1 wrong, 2 right with a hint, 3 right, 4 easy (flashcards)
   v     edit count: Undo, "Mark correct" and a poor handwriting step edit the last answer; the higher v wins
   ms    time from showing the card to answering (capped at 10 min), when known
   el    time since the card's previous answer, in ms (0: a new card)
   S0 D0 the FSRS memory before this answer, S D after (missing when the scheduler is Simple)
   iv    days until the card is due again (0: again today)
   x     1 when undone: kept, so the undo reaches other devices, but left out of stats and tuning
   q     1 while it still has to be synced; sy the v last synced.
   rs    1 when restored from a backup file: its time was set on whatever device answered, so sync never moves it.
   el and iv are lengths of time, not clock times, so only t needs the sync's clock fix. */
const REV_MS_MAX = 600000;
const newId = () => Date.now().toString(36) + "-" + [...crypto.getRandomValues(new Uint8Array(8))].map(b => (b % 36).toString(36)).join("");
const revPut = r => dbPut("revs", r);
const revGet = id => dbGet("revs", id);
const revInt = v => Math.max(0, Math.round(Number.isFinite(+v) ? +v : 0));
const REV_ID = /^[A-Za-z0-9_-]{8,40}$/;
const REV_MODE = /^(c|(s:)?[hpe]{1,3})$/;
const revOk = r => !!r && typeof r.id === "string" && REV_ID.test(r.id) && typeof r.deck === "string" && r.deck.length >= 1 && r.deck.length <= 300 && typeof r.card === "string" && r.card.length >= 1 && r.card.length <= 600 && typeof r.mode === "string" && REV_MODE.test(r.mode) && revInt(r.t) > 0 && [1, 2, 3, 4].includes(+r.g);
/* a review as it is synced, saved in a backup or read back from one: plain numbers only, within the server's limits
   (server/src/reviews.ts) */

function revOut(r) {
  const o = { id: r.id, deck: r.deck, mode: r.mode, card: r.card, t: revInt(r.t), g: +r.g, v: Math.min(1000, revInt(r.v)), el: revInt(r.el), iv: Math.min(36500, revInt(r.iv)) };
  if (r.ms != null && Number.isFinite(+r.ms)) {
    o.ms = Math.min(REV_MS_MAX, revInt(r.ms));
  }
  for (const k of ["S0", "S"]) {
    if (Number.isFinite(r[k]) && r[k] >= 0 && r[k] <= 36500) {
      o[k] = +r[k];
    }
  }
  for (const k of ["D0", "D"]) {
    if (Number.isFinite(r[k]) && r[k] >= 0 && r[k] <= 10) {
      o[k] = +r[k];
    }
  }
  if (r.x) {
    o.x = 1;
  }
  if (r.rs) {
    o.rs = 1;
  }
  return o;
}

/* every answer still to sync */
const revsQueued = () => tx("revs", "readonly", o => o.index("q").getAll());

/* the answers a sync is sending right now (cloud.js clPushRevs): the server may already have them */
const revSending = new Set();

/* Undo: an answer that never left this device is simply removed; one that was synced, or is being sent right now, is
   marked undone (x) so the server and other devices learn about it too. */

async function revUndo(id) {
  const r = id && await revGet(id);
  if (!r) {
    return;
  }
  if (r.sy == null && !revSending.has(id)) {
    await dbDel("revs", id);
    return;
  }
  r.x = 1;
  r.v = (r.v || 0) + 1;
  r.q = 1;
  await revPut(r);
}

/* ---------- remembering renames and deletes, so sync can’t bring old names or deleted decks back ---------- */
const NK = "deckNames";
const nk = s => String(s).trim().toLowerCase();
const idT = id => +String(id).slice(1, 14) || 0;
const nameMap = () => {
  try {
    const o = JSON.parse(LS.get(NK, "{}"));
    return o && typeof o === "object" && !Array.isArray(o) ? o : {};
  }
  catch (e) {
    return {};
  }
};
const nameSave = o => LS.set(NK, JSON.stringify(o));
const markLive = n => {
  const o = nameMap();
  o[nk(n)] = { s: "live", t: Date.now() };
  nameSave(o);
};
const markDel = n => {
  const o = nameMap();
  o[nk(n)] = { s: "del", t: Date.now() };
  nameSave(o);
};
const markRen = (a, b) => {
  const o = nameMap();
  const t = Date.now();
  o[nk(a)] = { s: "ren", to: b, t };
  o[nk(b)] = { s: "live", t };
  nameSave(o);
};

function mergeNames(rem) {
  if (!rem || typeof rem !== "object" || Array.isArray(rem)) {
    return;
  }
  const o = nameMap();
  let ch = false;
  for (const k in rem) {
    const e = rem[k];
    if (!e || typeof e !== "object" || !["live", "del", "ren"].includes(e.s)) {
      continue;
    }
    const t = Number(e.t) || 0;
    const key = nk(k);
    if (!o[key] || t > (Number(o[key].t) || 0)) {
      o[key] = e.s === "ren" ? { s: "ren", to: String(e.to || ""), t } : { s: e.s, t };
      ch = true;
    }
  }
  if (ch) {
    nameSave(o);
  }
}

function resolveName(n) {
  const o = nameMap();
  let del = false;
  for (let i = 0; i < 10; i++) {
    const e = o[nk(n)];
    if (e && e.s === "ren" && e.to && nk(e.to) !== nk(n)) {
      n = e.to;
      continue;
    }
    if (e && e.s === "del") {
      del = true;
    }
    break;
  }
  return { name: n, del };
}

async function removeDeck(d) {
  const ms = (await dbKeys("media")).filter(k => String(k).startsWith(d.id + "|"));
  for (const k of ms) {
    await dbDel("media", k);
  }
  await dbDel("decks", d.id);
  await dbDel("prog", d.id);
}

/* apply deletes/renames learned from another device to the decks on this one (decks made after the change are left alone) */

async function applyNames() {
  const o = nameMap();
  const ds = await dbAll("decks");
  for (const d of ds) {
    const e = o[nk(d.name)];
    if (!e || e.s === "live" || idT(d.id) >= (Number(e.t) || 0)) {
      continue;
    }
    if (e.s === "del") {
      await removeDeck(d);
    } else if (e.s === "ren") {
      const r = resolveName(d.name).name;
      if (nk(r) !== nk(d.name) && !ds.some(x => x.id !== d.id && nk(x.name) === nk(r))) {
        d.name = r;
        await dbPut("decks", d);
        if (deck && deck.id === d.id) {
          deck.name = r;
        }
      }
    }
  }
}
