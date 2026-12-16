/* LearnTW · The sandbox: a testing panel for making a state by hand (presets, a station, a streak, reviews due, a fake
   date), saving it as a seed (a short code or a file) and loading that seed on another device, such as a phone on the
   Next site. Shown on this PC (localhost) and the phone preview links (wip-…); on Next only after the owner's unlock
   link from the admin panel; never on the live site.
   Loaded first, before every other script, so the fake date is in place before anything reads the clock.
   Sync guard: on a signed-in device, starting the sandbox syncs once, then signs this device out, keeping the session
   aside, so no test data can reach the account; cloud.ts also refuses every request while it is on. Leaving wipes the
   test data, signs back in and pulls the real progress back from the account. */

/* (the panel sits under the app's dialogs, z-index 30, which ask before each change) */
/* the sandbox's own hosts; Playwright (navigator.webdriver) gets it only when a test asks, so other tests never see it.
   Open on this PC and the phone preview links (only kleo makes those). Next is public (beta testers): there the panel
   needs the owner's unlock (sbxUnlocked). The live site never has it. */
const SBX_OPEN = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || /^wip-[a-z0-9-]+-learntw\./.test(location.hostname);
const SBX_NEXT = /^next-learntw\./.test(location.hostname);
const SBX = (SBX_OPEN || SBX_NEXT) && (!navigator.webdriver || sbxLs("sbxT") === "1");
/* the public half of the key that signs unlock links (SANDBOX_KEY of the admin panel, server/src/admin/sandbox.ts) */
const SBX_PUB: JsonWebKey = { kty: "EC", crv: "P-256", x: "pn04-h0Rc4PsSUZZYMogul9HcqsfxyxvxifE0hj-9WY", y: "3MeXb2ceHaqsXUmJxeI61Rd2KlIEg8dWnr6l6xzeIU0" };

function sbxLs(k: string): string | null {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
}
const sbxOn = () => SBX && sbxLs("sbxOn") === "1";

/* the fake date: Date.now() and new Date() run ahead by sbxDt ms. Set before a reload, so every screen agrees. Only
   while the sandbox is on, when sync is paused: a fake time never reaches an account. */
const SBX_DT = sbxOn() ? (+(sbxLs("sbxDt") || 0) || 0) : 0;
if (SBX_DT) {
  const RealDate = Date;
  type DArgs = [number, number, number?, number?, number?, number?, number?];
  class SbxDate extends RealDate {
    constructor(...a: unknown[]) {
      if (a.length === 0) {
        super(RealDate.now() + SBX_DT);
      } else if (a.length === 1) {
        super(a[0] as string | number | Date);
      } else {
        super(...(a as DArgs));
      }
    }
    static override now() {
      return RealDate.now() + SBX_DT;
    }
  }
  (globalThis as unknown as { Date: DateConstructor }).Date = SbxDate as unknown as DateConstructor;
}

/** a seed: progress by card index for each book (matched by its install name), the day log, and localStorage. Times
    are moved by whole days on load, so a seed made on Monday and loaded on Friday still has the same days due. */
interface Seed {
  k: "learntw-seed";
  v: 1;
  now: number;
  books: { src: string; n: number; c?: RecMap; m?: Record<string, RecMap>; u?: Record<string, CardNote> }[];
  log: LogDay[];
  ls: Record<string, string>;
}

/* localStorage that stays when the sandbox wipes or loads a state: the account, the sandbox itself, the preview strip,
   this device's id, the theme and sounds, and the books list cache */
const SBX_KEEP = /^(cl|sbx|pv|devId$|errSent$|theme$|sfx|gh)/;
const SBX_CODE = "LTW1.";

function sbxKeys() {
  const out: string[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!;
      if (!SBX_KEEP.test(k)) {
        out.push(k);
      }
    }
  } catch {
    /* no storage: nothing to list */
  }
  return out;
}

/* everything the sandbox owns goes: progress, the day log, the review log and settings (books stay installed) */
async function sbxWipe() {
  for (const s of ["prog", "log", "revs"] as const) {
    await tx(s, "readwrite", o => {
      o.clear();
    });
  }
  for (const k of sbxKeys()) {
    localStorage.removeItem(k);
  }
}

/* reload, and open the panel again afterwards */
function sbxReload() {
  try {
    sessionStorage.setItem("sbxOpen", "1");
  } catch {
    /* it just stays shut */
  }
  location.reload();
}

/* ---------- the sync guard ---------- */

async function sbxEnter(): Promise<boolean> {
  if (sbxOn()) {
    return true;
  }
  const signed = typeof clSignedIn === "function" && clSignedIn();
  const ok = await uiConfirm("Start the sandbox?", signed ? "This device syncs once, then signs out of your account while you test, so no test data reaches it.\n\nLeave the sandbox to wipe the test data and sign back in: your real progress comes back from your account." : "Test data replaces the progress on this device. You’re not signed in: save a backup first (Settings › Sync and backup) if you want to keep it.", { ok: "Start", zi: "試" });
  if (!ok) {
    return false;
  }
  if (signed) {
    await cloudSync(true);
    const left = (await clChanges()).length + (await dbAll("revs")).filter(r => r.q).length;
    if (!navigator.onLine || left) {
      await uiConfirm("Couldn’t sync", "Some progress hasn’t reached your account yet. Go online, sync in Settings, then try again.", { note: true });
      return false;
    }
    localStorage.setItem("sbxAcct", JSON.stringify({ clTok: LS.get("clTok", ""), clUser: LS.get("clUser", ""), clCode: LS.get("clCode", "") }));
    clForget();
  }
  localStorage.setItem("sbxOn", "1");
  return true;
}

async function sbxLeave() {
  let acct: Record<string, string> | null;
  try {
    acct = JSON.parse(sbxLs("sbxAcct") || "null") as Record<string, string> | null;
  } catch {
    acct = null;
  }
  const ok = await uiConfirm("Leave the sandbox?", "The test data on this device is wiped." + (acct ? " Then this device signs back in and your progress comes back from your account." : ""), { ok: "Leave", danger: true });
  if (!ok) {
    return;
  }
  await sbxWipe();
  for (const k of ["sbxOn", "sbxDt", "sbxAcct"]) {
    localStorage.removeItem(k);
  }
  if (acct) {
    for (const k of ["clTok", "clUser", "clCode"]) {
      if (acct[k]) {
        localStorage.setItem(k, acct[k]);
      }
    }
  }
  /* the start-up sync (main.ts) pulls everything back: clForget cleared what had been synced */
  location.reload();
}

/* ---------- making states ---------- */

const sbxMode = (d: Deck) => {
  const m = LS.get("mode@" + d.id, LS.get("mode", "h"));
  return /^[hpe]{1,3}$/.test(m) ? m : "h";
};
/* the book the presets use: a Taipei Metro book (lesson tags), else the first */
const sbxBook = (ds: Deck[]) => ds.find(d => d.pre !== false && d.cards.some(k => k.g)) || ds[0];
const sbxLessons = (d: Deck) => [...new Set(d.cards.map(k => k.g || "").filter(g => g))].sort();
/* card indexes in trip order: by lesson, then as in the book; cards without a lesson last */
const sbxOrder = (d: Deck) => d.cards.map((k, i) => i).sort((a, b) => (d.cards[a].g || "~").localeCompare(d.cards[b].g || "~") || a - b);

/* a learned card (step 2-6, so the counts spread over learning, reviewing and mastered); due: due now, else later */
function sbxRec(now: number, i: number, due: boolean): Rec {
  const iv = 3 + (i % 18);
  const t = addDays(now, -(1 + (i % 5)));
  const d = due ? now - (1 + (i % 20)) * 36e5 : addDays(now, iv);
  return { b: 2 + (i % 5), d, s: 4 + (i % 3), r: 4, w: i % 3, t, S: iv, D: 5, L: t };
}

/* book d: the first `learned` cards in trip order learned, the first `due` of those due now; the rest new */
async function sbxSetBook(d: Deck, learned: number, due: number) {
  const now = Date.now();
  const old = await dbGet("prog", d.id);
  const R: RecMap = {};
  sbxOrder(d).slice(0, Math.max(0, learned)).forEach((i, n) => {
    R[i] = sbxRec(now, i, n < due);
  });
  await dbPut("prog", { id: d.id, c: {}, m: { [sbxMode(d)]: R }, ...(old && old.u ? { u: old.u } : {}) });
}

/* cards before lesson g (a station) */
const sbxBefore = (d: Deck, g: string) => d.cards.filter(k => k.g && k.g < g).length;

/* the day log: `days` days in a row of 20 answers, ending today or (today off) yesterday */
async function sbxSetStreak(days: number, todayToo: boolean) {
  await tx("log", "readwrite", o => {
    o.clear();
  });
  const out: LogDay[] = [];
  for (let i = todayToo ? 0 : 1; out.length < days; i++) {
    const id = new Date(addDays(Date.now(), -i)).toLocaleDateString("sv");
    out.push({ id, n: 20, ok: 17, mn: 20, mok: 17 });
  }
  await putMany("log", out);
}

/* stamps follow the state: what it earns is stamped today, nothing earlier is kept */
async function sbxStamps() {
  LS.set("stamps", "{}");
  await checkStamps();
  LS.set("lastEdit", String(Date.now()));
}

const SBX_PRESETS: Record<string, { label: string; run: (d: Deck) => Promise<void> }> = {
  newu: { label: "New user", run: async () => {
    await sbxWipe();
  } },
  mid: { label: "Mid-trip", run: async d => {
    const L = sbxLessons(d);
    const n = sbxBefore(d, L[Math.floor(L.length / 2)] || "~");
    await sbxSetBook(d, n, 8);
    await sbxSetStreak(5, true);
  } },
  done: { label: "Line done", run: async d => {
    await sbxSetBook(d, d.cards.length, 0);
    await sbxSetStreak(12, true);
  } },
  due: { label: "Many due", run: async d => {
    const n = Math.round(d.cards.length * 2 / 3);
    await sbxSetBook(d, n, Math.min(n, 150));
    await sbxSetStreak(3, false);
  } },
  risk: { label: "Streak at risk", run: async d => {
    const L = sbxLessons(d);
    await sbxSetBook(d, sbxBefore(d, L[Math.floor(L.length / 3)] || "~"), 5);
    await sbxSetStreak(6, false);
  } },
};

/* ---------- seeds ---------- */

/* per-book localStorage ("mode@<deck id>", lastDeck) names a deck id, which differs per device: a seed names the book */
async function sbxMake(): Promise<Seed> {
  const ds = await dbAll("decks");
  const ids = new Map(ds.map(d => [d.id, deckKey(d)]));
  const books: Seed["books"] = [];
  for (const d of ds) {
    const p = await dbGet("prog", d.id);
    if (p) {
      books.push({ src: deckKey(d), n: d.cards.length, c: p.c, m: p.m, u: p.u });
    }
  }
  const ls: Record<string, string> = {};
  for (const k of sbxKeys()) {
    const at = /^(.*)@(.+)$/.exec(k);
    const v = localStorage.getItem(k) || "";
    if (at && ids.has(at[2])) {
      ls[at[1] + "@@" + ids.get(at[2])] = v;
    } else if (k === "lastDeck" && ids.has(v)) {
      ls["lastDeck@"] = ids.get(v)!;
    } else {
      ls[k] = v;
    }
  }
  return { k: "learntw-seed", v: 1, now: Date.now(), books, log: await dbAll("log"), ls };
}

async function sbxLoad(s: Seed) {
  if (!s || s.k !== "learntw-seed" || s.v !== 1 || !Array.isArray(s.books) || !Array.isArray(s.log) || !s.ls || typeof s.ls !== "object") {
    throw new Error("not a LearnTW seed");
  }
  const ds = await dbAll("decks");
  const byKey = new Map(ds.map(d => [deckKey(d), d]));
  const missing = s.books.filter(b => !byKey.has(b.src)).map(b => prettyDeck(b.src));
  if (missing.length) {
    throw new Error("install these books first: " + missing.join(", "));
  }
  /* whole days between the seed and now: every date moves by that much */
  const dd = dayDiff(+s.now || Date.now(), Date.now());
  const ms = (t: unknown) => Number.isFinite(t) && (t as number) > 0 ? addDays(t as number, dd) : t as number;
  const day = (id: string) => /^\d{4}-\d\d-\d\d$/.test(id) ? new Date(addDays(new Date(id + "T12:00").getTime(), dd)).toLocaleDateString("sv") : id;
  const shift = (R: RecMap | undefined) => {
    const o: RecMap = {};
    for (const i in R || {}) {
      const r = R![i];
      o[i] = { ...r, d: ms(r.d), t: ms(r.t), ...(r.L ? { L: ms(r.L) } : {}) };
    }
    return o;
  };
  await sbxWipe();
  for (const b of s.books) {
    const d = byKey.get(b.src)!;
    const m: Record<string, RecMap> = {};
    for (const k in b.m || {}) {
      m[k] = shift(b.m![k]);
    }
    await dbPut("prog", { id: d.id, c: shift(b.c), m, ...(b.u ? { u: b.u } : {}) });
  }
  await putMany("log", s.log.filter(l => l && typeof l.id === "string").map(l => ({ ...l, id: day(l.id) })));
  for (const k in s.ls) {
    const at = /^(.*)@@(.+)$/.exec(k);
    let v = String(s.ls[k]);
    if (k === "stamps") {
      try {
        const g = JSON.parse(v) as Record<string, string>;
        for (const x in g) {
          g[x] = day(g[x]);
        }
        v = JSON.stringify(g);
      } catch {
        /* kept as it was */
      }
    }
    if (SBX_KEEP.test(k)) {
      continue;
    }
    if (at) {
      if (byKey.has(at[2])) {
        localStorage.setItem(at[1] + "@" + byKey.get(at[2])!.id, v);
      }
    } else if (k === "lastDeck@") {
      if (byKey.has(v)) {
        localStorage.setItem("lastDeck", byKey.get(v)!.id);
      }
    } else {
      localStorage.setItem(k, v);
    }
  }
}

/* a seed as a short paste code: gzip, then base64url */
async function sbxEncode(s: Seed) {
  const z = new Uint8Array(await new Response(new Blob([JSON.stringify(s)]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
  let b = "";
  for (let i = 0; i < z.length; i += 8192) {
    b += String.fromCharCode(...z.subarray(i, i + 8192));
  }
  return SBX_CODE + btoa(b).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/* a paste code or a seed file's text */
async function sbxDecode(t: string): Promise<Seed> {
  t = t.trim();
  if (t.startsWith("{")) {
    return JSON.parse(t) as Seed;
  }
  const c = t.replace(/\s+/g, "");
  if (!c.startsWith(SBX_CODE)) {
    throw new Error("not a seed code (it starts with " + SBX_CODE + ")");
  }
  const b = atob(c.slice(SBX_CODE.length).replace(/-/g, "+").replace(/_/g, "/"));
  const z = Uint8Array.from(b, ch => ch.charCodeAt(0));
  return JSON.parse(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream("gzip"))).text()) as Seed;
}

/* ---------- the panel ---------- */

const SBX_CSS = `
.sbx{position:fixed;inset:0;z-index:29;background:rgba(0,0,0,.45);display:flex;justify-content:center;align-items:flex-start;overflow:auto;padding:16px 8px}
.sbx-p{background:var(--card);color:var(--tx);border:1px solid var(--bd);border-radius:12px;max-width:440px;width:100%;padding:14px;font-size:14px}
.sbx-p h2{font-size:17px;margin:0 0 4px;display:flex;justify-content:space-between;align-items:center}
.sbx-p h3{font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:var(--mut);margin:14px 0 6px}
.sbx-p p{margin:4px 0;color:var(--mut)}
.sbx-r{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:4px 0}
.sbx-p button{min-height:34px;padding:0 10px;border:1px solid var(--bd);border-radius:8px;background:var(--page);color:var(--tx);font:inherit;cursor:pointer}
.sbx-p input,.sbx-p select,.sbx-p textarea{font:inherit;color:var(--tx);background:var(--page);border:1px solid var(--bd);border-radius:6px;padding:5px 6px}
.sbx-p input[type=number]{width:70px}
.sbx-p select{max-width:200px}
.sbx-p textarea{width:100%;height:64px;font-size:11px;font-family:monospace;box-sizing:border-box}
.sbx-p .sbx-x{border:0;font-size:20px;min-height:0}
.sbx-p .sbx-lv{border-color:var(--bad);color:var(--bad)}
.sbx-pill{position:fixed;left:8px;bottom:calc(env(safe-area-inset-bottom) + 72px);z-index:28;background:#d81b1b;color:#fff;border:0;border-radius:99px;padding:5px 10px;font:600 12px/1 system-ui;box-shadow:0 1px 4px rgba(0,0,0,.3);cursor:pointer}
`;

function sbxStyle() {
  if (!document.getElementById("sbxcss")) {
    const s = document.createElement("style");
    s.id = "sbxcss";
    s.textContent = SBX_CSS;
    document.head.append(s);
  }
}

const sbxDays = () => Math.round(SBX_DT / DAY);
const sbxStatus = () => (sbxOn() ? "On" + (sbxLs("sbxAcct") ? " · signed out, sync paused" : " · sync paused") : "Off") + " · date " + today() + (SBX_DT ? " (+" + sbxDays() + " days)" : "");

/* runs a state change: the sandbox starts first (the sync guard), then the page reloads to show the new state */
async function sbxDo(f: () => Promise<void>) {
  try {
    if (!(await sbxEnter())) {
      return;
    }
    await f();
    LS.set("lastEdit", String(Date.now()));
    sbxReload();
  } catch (e) {
    toast("Sandbox: " + ((e as Error).message || String(e)), 4000);
  }
}

async function sbxOpen() {
  sbxStyle();
  document.getElementById("sbx")?.remove();
  const ds = (await dbAll("decks")).sort((a, b) => a.name.localeCompare(b.name));
  const d0 = ds.length ? sbxBook(ds) : null;
  const w = document.createElement("div");
  w.id = "sbx";
  w.className = "sbx";
  const opt = (v: string, t: string) => "<option value=\"" + escH(v) + "\">" + escH(t) + "</option>";
  w.innerHTML = "<div class=\"sbx-p\" role=\"dialog\" aria-label=\"Sandbox\"><h2>Sandbox <button class=\"sbx-x\" type=\"button\" data-a=\"close\" aria-label=\"Close\">×</button></h2>"
    + "<p id=\"sbxst\"></p><p>Testing only: never on the live site.</p>"
    + "<h3>Presets</h3><div class=\"sbx-r\">" + Object.keys(SBX_PRESETS).map(k => "<button type=\"button\" data-p=\"" + k + "\">" + SBX_PRESETS[k].label + "</button>").join("") + "</div>"
    + "<h3>Edit</h3><div class=\"sbx-r\">Book <select id=\"sbxbk\">" + ds.map(d => opt(d.id, prettyDeck(d.name))).join("") + "</select></div>"
    + "<div class=\"sbx-r\">Station <select id=\"sbxst2\"></select><button type=\"button\" data-a=\"jump\">Jump here</button></div>"
    + "<div class=\"sbx-r\">Words learned <input id=\"sbxw\" type=\"number\" min=\"0\" value=\"0\"> due now <input id=\"sbxdu\" type=\"number\" min=\"0\" value=\"0\"><button type=\"button\" data-a=\"words\">Set</button></div>"
    + "<div class=\"sbx-r\">Streak <input id=\"sbxsk\" type=\"number\" min=\"0\" value=\"5\"> days <label><input id=\"sbxtd\" type=\"checkbox\" checked> incl. today</label><button type=\"button\" data-a=\"streak\">Set</button></div>"
    + "<h3>Date</h3><div class=\"sbx-r\"><button type=\"button\" data-t=\"1\">+1 day</button><button type=\"button\" data-t=\"7\">+1 week</button><button type=\"button\" data-t=\"0\">Real date</button></div>"
    + "<h3>Seed</h3><div class=\"sbx-r\"><button type=\"button\" data-a=\"copy\">Copy code</button><button type=\"button\" data-a=\"file\">Save file</button>" + ("share" in navigator ? "<button type=\"button\" data-a=\"share\">Share</button>" : "") + "</div>"
    + "<textarea id=\"sbxcode\" placeholder=\"Paste a seed code here\" spellcheck=\"false\" autocomplete=\"off\"></textarea>"
    + "<div class=\"sbx-r\"><button type=\"button\" data-a=\"load\">Load code</button><button type=\"button\" data-a=\"loadf\">Load file</button><input id=\"sbxf\" type=\"file\" accept=\".json,.txt,application/json,text/plain\" hidden></div>"
    + (sbxOn() ? "<h3>Done</h3><div class=\"sbx-r\"><button class=\"sbx-lv\" type=\"button\" data-a=\"leave\">Leave sandbox</button></div>" : "")
    + "</div>";
  document.body.append(w);
  const q = <T extends HTMLElement>(s: string) => w.querySelector<T>(s)!;
  q("#sbxst").textContent = sbxStatus();
  const bk = () => ds.find(d => d.id === q<HTMLSelectElement>("#sbxbk").value);
  const paintBook = async () => {
    const d = bk();
    if (!d) {
      return;
    }
    q("#sbxst2").innerHTML = sbxLessons(d).map(g => opt(g, g)).join("");
    const p = await dbGet("prog", d.id);
    let l = 0;
    let due = 0;
    const m = sbxMode(d);
    d.cards.forEach((k, i) => {
      const r = p ? getRec(p, m, i) : null;
      if (r && r.b >= 2) {
        l++;
      }
      if (r && r.d <= Date.now()) {
        due++;
      }
    });
    q<HTMLInputElement>("#sbxw").value = String(l);
    q<HTMLInputElement>("#sbxdu").value = String(due);
  };
  if (d0) {
    q<HTMLSelectElement>("#sbxbk").value = d0.id;
    await paintBook();
  }
  q("#sbxbk").onchange = () => void paintBook();
  const num = (id: string) => Math.max(0, Math.round(+q<HTMLInputElement>(id).value || 0));
  const needBook = () => {
    const d = bk();
    if (!d) {
      toast("Install a book first", 3000);
    }
    return d;
  };
  const close = () => w.remove();
  w.onclick = async e => {
    const t = e.target as HTMLElement;
    if (t === w) {
      close();
      return;
    }
    const b = t.closest<HTMLButtonElement>("button");
    if (!b) {
      return;
    }
    const a = b.dataset.a;
    if (b.dataset.p) {
      const p = SBX_PRESETS[b.dataset.p];
      const d = b.dataset.p === "newu" ? null : needBook();
      if (b.dataset.p !== "newu" && !d) {
        return;
      }
      await sbxDo(async () => {
        await sbxWipe();
        await p.run(d!);
        if (d) {
          LS.set("lastDeck", d.id);
          await sbxStamps();
        }
      });
    } else if (b.dataset.t) {
      const n = +b.dataset.t;
      await sbxDo(async () => {
        localStorage.setItem("sbxDt", n ? String(SBX_DT + n * DAY) : "0");
      });
    } else if (a === "close") {
      close();
    } else if (a === "jump") {
      const d = needBook();
      if (d) {
        await sbxDo(async () => {
          await sbxSetBook(d, sbxBefore(d, q<HTMLSelectElement>("#sbxst2").value), 0);
          LS.set("lastDeck", d.id);
          await sbxStamps();
        });
      }
    } else if (a === "words") {
      const d = needBook();
      if (d) {
        await sbxDo(async () => {
          await sbxSetBook(d, num("#sbxw"), num("#sbxdu"));
          await sbxStamps();
        });
      }
    } else if (a === "streak") {
      await sbxDo(async () => {
        await sbxSetStreak(num("#sbxsk"), q<HTMLInputElement>("#sbxtd").checked);
        await sbxStamps();
      });
    } else if (a === "copy" || a === "share" || a === "file") {
      try {
        const s = await sbxMake();
        const code = await sbxEncode(s);
        q<HTMLTextAreaElement>("#sbxcode").value = code;
        if (a === "copy") {
          try {
            await navigator.clipboard.writeText(code);
            toast("Seed code copied (" + code.length + " characters)");
          } catch {
            q<HTMLTextAreaElement>("#sbxcode").select();
            toast("Select and copy the code", 3000);
          }
        } else if (a === "share") {
          await navigator.share({ title: "LearnTW seed", text: code }).catch(() => undefined);
        } else {
          const u = URL.createObjectURL(new Blob([JSON.stringify(s)], { type: "application/json" }));
          const l = document.createElement("a");
          l.href = u;
          l.download = "learntw-seed-" + today() + ".json";
          l.click();
          setTimeout(() => URL.revokeObjectURL(u), 5000);
        }
      } catch (err) {
        toast("Sandbox: " + ((err as Error).message || String(err)), 4000);
      }
    } else if (a === "load") {
      const text = q<HTMLTextAreaElement>("#sbxcode").value;
      if (!text.trim()) {
        toast("Paste a seed code first");
        return;
      }
      await sbxDo(async () => sbxLoad(await sbxDecode(text)));
    } else if (a === "loadf") {
      q<HTMLInputElement>("#sbxf").click();
    } else if (a === "leave") {
      await sbxLeave();
    }
  };
  q<HTMLInputElement>("#sbxf").onchange = async () => {
    const f = q<HTMLInputElement>("#sbxf").files![0];
    if (f) {
      const text = await f.text();
      await sbxDo(async () => sbxLoad(await sbxDecode(text)));
    }
  };
}

const sbxB64 = (t: string) => Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));

/* an unlock token "<claims>.<signature>" from the admin panel: signed with SANDBOX_KEY, for this site, not expired.
   Anything else (no token, a bad one, no WebCrypto) is false. */
async function sbxTokenOk(t: string | null): Promise<boolean> {
  try {
    const [body, sig] = String(t || "").split(".");
    if (!body || !sig) {
      return false;
    }
    const key = await crypto.subtle.importKey("jwk", SBX_PUB, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    if (!(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, sbxB64(sig), new TextEncoder().encode(body)))) {
      return false;
    }
    const c = JSON.parse(new TextDecoder().decode(sbxB64(body))) as { h?: unknown; exp?: unknown };
    return c.h === location.hostname && typeof c.exp === "number" && c.exp > Date.now();
  } catch {
    return false;
  }
}

/* Next: a link from the admin panel (#sbx=…) is checked and kept on this device; the panel shows only with a good one */
async function sbxUnlocked(): Promise<boolean> {
  if (SBX_OPEN) {
    return true;
  }
  const m = /[#&]sbx=([\w.-]+)/.exec(location.hash);
  if (m) {
    history.replaceState(null, "", location.pathname + location.search);
    if (await sbxTokenOk(m[1])) {
      localStorage.setItem("sbxKey", m[1]);
      toast("Sandbox unlocked on this device");
      return true;
    }
    toast("That sandbox link isn’t valid", 3000);
  }
  if (await sbxTokenOk(sbxLs("sbxKey"))) {
    return true;
  }
  localStorage.removeItem("sbxKey");
  return false;
}

/* the way in: a button under Settings › Help and about, and a red pill on screen while the sandbox is on */
async function sbxInit() {
  /* a sandbox left on stays visible, so it can always be left (and sync resumed), even after the unlock expires */
  if (!SBX || (!(await sbxUnlocked()) && !sbxOn())) {
    return;
  }
  sbxStyle();
  const pv = document.getElementById("setpv");
  if (pv && !document.getElementById("setsbx")) {
    const b = document.createElement("button");
    b.className = "ob";
    b.id = "setsbx";
    b.type = "button";
    b.textContent = "Sandbox (testing)";
    b.onclick = () => {
      closeSettings();
      void sbxOpen();
    };
    pv.after(b);
  }
  if (sbxOn() || SBX_DT) {
    const p = document.createElement("button");
    p.className = "sbx-pill";
    p.id = "sbxpill";
    p.type = "button";
    p.textContent = "SANDBOX" + (SBX_DT ? " +" + sbxDays() + "d" : "");
    p.onclick = () => void sbxOpen();
    document.body.append(p);
  }
  try {
    if (sessionStorage.getItem("sbxOpen") === "1") {
      sessionStorage.removeItem("sbxOpen");
      void sbxOpen();
    }
  } catch {
    /* no session storage: it stays shut */
  }
}
/* every script has loaded by then (the page's scripts sit at the end of the body) */
document.addEventListener("DOMContentLoaded", () => void sbxInit());
