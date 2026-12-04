/* LearnTW · IndexedDB storage, and remembering renames and deletes */

/* ---------- storage (IndexedDB) ---------- */
/* Raise DB_VERSION to add a store. Upgrades only create the stores that are missing: creating one that already exists
   throws, which would abort the upgrade and leave the app unable to open its storage at all. */
const DB_VERSION = 1;
const STORES = ["decks", "media", "prog", "log"];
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
