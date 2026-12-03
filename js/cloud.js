/* LearnTW · Accounts and cloud sync, talking to the Worker in server/.

   Offline-first: this device's IndexedDB stays the source of truth while you study. Sync runs when the app opens,
   when you come back to it, when a session ends, and from Settings. It pushes only what changed since the last sync,
   then pulls what changed elsewhere. Every merge rule (newest answer wins, devices' daily counts add up, earliest
   stamp wins) is the same here and on the server, so syncing twice, or in any order, gives the same result. */
const CL = { api: String(CLOUD.api || "").replace(/\/+$/, ""), gid: String(CLOUD.googleClientId || "") };
const clOn = () => !!(CL.api && CL.gid);
const clTok = () => LS.get("clTok", "");
const clSignedIn = () => clOn() && !!clTok();
const clUser = () => {
  try {
    return JSON.parse(LS.get("clUser", "null"));
  }
  catch (e) {
    return null;
  }
};
const devId = () => {
  let d = LS.get("devId", "");
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(d)) {
    d = "d" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
    LS.set("devId", d);
  }
  return d;
};
const deckKey = d => d.name; /* the deck's file name, the same on every device it was installed on */

async function api(method, path, body) {
  const r = await fetch(CL.api + path, { method, headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(clTok() ? { Authorization: "Bearer " + clTok() } : {}) }, body: body ? JSON.stringify(body) : undefined });
  let j = null;
  try {
    j = await r.json();
  }
  catch (e) {
  }
  if (r.status === 401 && clTok() && path !== "/auth/google") {
    clForget();
    paintAcct("You were signed out. Sign in again to keep syncing.");
  }
  if (!r.ok) {
    throw new Error((j && j.error) || ("the server answered " + r.status));
  }
  return j;
}

/* ---- what has already been sent: a short fingerprint per item, so each sync only sends real changes ---- */
const fp = s => {
  let h = 5381;
  for (let i = 0; i < s.length; i++) {
    h = (h * 33 ^ s.charCodeAt(i)) >>> 0;
  }
  return h.toString(36);
};
const sentGet = () => {
  try {
    return JSON.parse(LS.get("clSent", "{}")) || {};
  }
  catch (e) {
    return {};
  }
};
const sentSave = o => LS.set("clSent", JSON.stringify(o));
const num = v => Number.isFinite(+v) ? +v : 0;
const int0 = v => Math.max(0, Math.round(num(v)));

/* a card record as it is sent and stored: plain numbers only */

function cleanRec(r) {
  const o = { b: int0(r.b), d: num(r.d), s: int0(r.s), r: int0(r.r), w: int0(r.w), t: int0(r.t) };
  if (r.tw) {
    o.tw = int0(r.tw);
  }
  if (Number.isFinite(r.S) && Number.isFinite(r.D) && Number.isFinite(r.L)) {
    o.S = +r.S;
    o.D = +r.D;
    o.L = +r.L;
  }
  return o;
}

/* this device's own answers for a day (a day's total can include other devices' answers pulled earlier) */
const ownN = l => l.mn != null ? l.mn : Math.max(0, l.n - (l.xn || 0));
const ownOk = l => l.mok != null ? l.mok : Math.max(0, l.ok - (l.xok || 0));

async function clChanges() {
  const sent = sentGet();
  const out = [];
  const ds = await dbAll("decks");
  const first = LS.get("clInit", "") !== "1";
  const td = today();
  const add = (kind, key, item) => {
    const k = fp(kind + "\u0001" + key);
    const v = fp(JSON.stringify({ ...item, history: undefined }));
    if (sent[k] !== v) {
      out.push({ kind, item, k, v });
    }
  };
  for (const d of ds) {
    const p = (prog && prog.id === d.id) ? prog : await dbGet("prog", d.id);
    if (!p) {
      continue;
    }
    const dk = deckKey(d);
    const modes = { ...(p.m || {}) };
    if (p.c && Object.keys(p.c).length) {
      modes.c = p.c;
    }
    for (const m in modes) {
      for (const i in modes[m]) {
        const r = modes[m][i];
        const k = d.cards[i];
        if (!r || !k || !(r.s || r.t)) {
          continue;
        }
        add("cards", dk + "|" + m + "|" + kk(k), { deck: dk, mode: m, card: kk(k), rec: cleanRec(r) });
      }
    }
    for (const i in (p.u || {})) {
      const u = p.u[i];
      const k = d.cards[i];
      if (!u || !k) {
        continue;
      }
      add("notes", dk + "|" + kk(k), { deck: dk, card: kk(k), text: String(u.t || "").slice(0, 4000), t: int0(u.at) || 1 });
    }
  }
  for (const l of await dbAll("log")) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(l.id)) {
      continue;
    }
    const n = int0(ownN(l));
    const ok = Math.min(n, int0(ownOk(l)));
    if (!n && !ok) {
      continue;
    }
    const it = { day: l.id, n, ok };
    if (first && l.id < td) {
      it.history = true;
    }
    add("days", l.id, it);
  }
  const g = stampsGot();
  for (const k in g) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(g[k])) {
      add("stamps", k, { k, day: g[k] });
    }
  }
  return out;
}

async function clPush() {
  const ch = await clChanges();
  if (!ch.length) {
    return 0;
  }
  const sent = sentGet();
  for (let i = 0; i < ch.length; i += 1500) {
    const part = ch.slice(i, i + 1500);
    const body = { device: devId(), cards: [], notes: [], days: [], stamps: [] };
    part.forEach(c => body[c.kind].push(c.item));
    await api("POST", "/sync/push", body);
    part.forEach(c => {
      sent[c.k] = c.v;
    });
    sentSave(sent);
  }
  return ch.length;
}

async function clPull() {
  const ds = await dbAll("decks");
  const keys = ds.map(deckKey).sort().join("\n");
  /* a book installed since the last sync may already have progress on the server: fetch everything once */
  if (LS.get("clDecks", "") !== keys) {
    LS.set("clSince", "0");
  }
  const since = +LS.get("clSince", "0") || 0;
  const sent = sentGet();
  const byKey = {};
  const progs = {};
  const changed = new Set();
  let after = null;
  let now = 0;
  let got = 0;
  for (const d of ds) {
    byKey[deckKey(d)] = d;
  }
  const idx = d => d._ix || (d._ix = new Map(d.cards.map((k, i) => [kk(k), i])));
  const progOf = async (d) => progs[d.id] || (progs[d.id] = (prog && prog.id === d.id) ? prog : ((await dbGet("prog", d.id)) || { id: d.id, c: {}, m: {} }));
  do {
    const r = await api("GET", "/sync/pull?device=" + encodeURIComponent(devId()) + "&since=" + since + (after ? "&after=" + encodeURIComponent(after) : ""));
    if (!after) {
      now = r.now;
      for (const n of r.notes || []) {
        const d = byKey[n.deck];
        const i = d && idx(d).get(n.card);
        if (i == null) {
          continue;
        }
        const p = await progOf(d);
        const u = (p.u || (p.u = {}));
        if (!u[i] || num(n.t) > num(u[i].at)) {
          if (n.text) {
            u[i] = { t: n.text, at: num(n.t) };
          } else {
            delete u[i];
          }
          changed.add(d.id);
        }
        sent[fp("notes\u0001" + n.deck + "|" + n.card)] = fp(JSON.stringify({ deck: n.deck, card: n.card, text: n.text, t: num(n.t) }));
      }
      /* on the first sync, a past day another device already reported was a copy of its history (old GitHub sync or a
           save file), not answers made here: the server kept the other device's count, so this one drops its copy */
      const first = LS.get("clInit", "") !== "1";
      const td = today();
      for (const x of r.days || []) {
        const l = (await dbGet("log", x.day)) || { id: x.day, n: 0, ok: 0 };
        let mn = ownN(l);
        let mok = ownOk(l);
        if (first && x.day < td && int0(x.n) > 0) {
          mn = 0;
          mok = 0;
        }
        Object.assign(l, { mn, mok, xn: int0(x.n), xok: int0(x.ok), n: mn + int0(x.n), ok: mok + int0(x.ok) });
        await dbPut("log", l);
      }
      if ((r.stamps || []).length) {
        const g = stampsGot();
        let ch = false;
        for (const s of r.stamps) {
          if (!g[s.k] || s.day < g[s.k]) {
            g[s.k] = s.day;
            ch = true;
          }
          if (g[s.k] === s.day) {
            sent[fp("stamps\u0001" + s.k)] = fp(JSON.stringify({ k: s.k, day: s.day }));
          }
        }
        if (ch) {
          LS.set("stamps", JSON.stringify(g));
        }
      }
    }
    for (const c of r.cards || []) {
      const d = byKey[c.deck];
      const i = d && idx(d).get(c.card);
      if (i == null) {
        continue;
      }
      const p = await progOf(d);
      const box = c.mode === "c" ? (p.c || (p.c = {})) : ((p.m || (p.m = {}))[c.mode] || (p.m[c.mode] = {}));
      const l = box[i];
      const v = cleanRec(c.rec);
      if (!l || v.t > num(l.t) || (v.t === num(l.t) && v.s > num(l.s))) {
        box[i] = v;
        changed.add(d.id);
        got++;
      }
      sent[fp("cards\u0001" + c.deck + "|" + c.mode + "|" + c.card)] = fp(JSON.stringify({ deck: c.deck, mode: c.mode, card: c.card, rec: v }));
    }
    after = r.next;
  } while (after);
  for (const id of changed) {
    await dbPut("prog", progs[id]);
  }
  sentSave(sent);
  LS.set("clSince", String(Math.max(0, now - 10000)));
  LS.set("clDecks", keys);
  return got;
}

/* ---- running a sync ---- */
let clBusy = false;
const clDirty = () => +LS.get("lastEdit", "0") > +LS.get("clLast", "0");

async function cloudSync(quiet) {
  if (!clSignedIn() || clBusy) {
    return;
  }
  if (!navigator.onLine) {
    paintAcct();
    return;
  }
  clBusy = true;
  if (!quiet) {
    paintAcct("Syncing…");
  }
  try {
    const pushed = await clPush();
    const pulled = await clPull();
    LS.set("clInit", "1");
    LS.set("clLast", String(Date.now()));
    paintAcct();
    const busy = !$("quiz").classList.contains("hid") || !$("tn").classList.contains("hid");
    if (pulled && !busy) {
      if (!$("home").classList.contains("hid")) {
        home();
      } else if (!$("deck").classList.contains("hid") && deck) {
        openDeck(deck.id);
      }
    }
    return { pushed, pulled };
  }
  catch (e) {
    paintAcct("Couldn’t sync: " + e.message);
  }
  finally {
    clBusy = false;
    updSync();
  }
}

/* ---- signing in and out ---- */

function clForget() {
  ["clTok", "clUser", "clSince", "clSent", "clInit", "clLast", "clDecks"].forEach(k => {
    try {
      localStorage.removeItem(k);
    }
    catch (e) {
    }
  });
}

async function onGoogle(resp) {
  try {
    paintAcct("Signing in…");
    const r = await api("POST", "/auth/google", { credential: resp.credential, device: devId() });
    LS.set("clTok", r.token);
    LS.set("clUser", JSON.stringify(r.user || {}));
    paintAcct();
    toast("Signed in as " + ((r.user && (r.user.name || r.user.email)) || "you"));
    await cloudSync();
  }
  catch (e) {
    paintAcct("Couldn’t sign in: " + e.message);
  }
}

/* Google's own button (its rules don't allow a home-made one). It is drawn in Google's light "outline" style and blended
   into the page by CSS (overlays.css), so its white turns into the paper colour, or into the dark page in dark mode. */
let gInit = false;

async function gButton() {
  const host = $("gbtn");
  if (!host) {
    return;
  }
  const theme = document.documentElement.dataset.theme || "system";
  if (host.dataset.drawn === theme && host.querySelector("iframe")) {
    return;
  }
  host.dataset.drawn = theme;
  try {
    await loadJS("https://accounts.google.com/gsi/client");
    if (!gInit) {
      google.accounts.id.initialize({ client_id: CL.gid, callback: onGoogle, ux_mode: "popup", auto_select: false, cancel_on_tap_outside: true });
      gInit = true;
    }
    host.textContent = "";
    host.classList.remove("ready");
    /* show it once Google's real button has loaded (or after 2.5 s whatever happens) */
    const show = () => host.classList.add("ready");
    const t = setTimeout(show, 2500);
    new MutationObserver((m, o) => {
      const f = host.querySelector("iframe");
      if (f) {
        o.disconnect();
        f.addEventListener("load", () => {
          clearTimeout(t);
          setTimeout(show, 60);
        }, { once: true });
      }
    }).observe(host, { childList: true, subtree: true });
    google.accounts.id.renderButton(host, { type: "standard", theme: "outline", size: "large", shape: "rectangular", text: "signin_with", logo_alignment: "left", width: Math.min(320, Math.max(220, host.clientWidth || 300)) });
  }
  catch (e) {
    host.innerHTML = "<p class=\"pv\">Google sign-in couldn’t load. Check your connection, then open Settings again.</p>";
  }
}

/* ---- the Account box in Settings ---- */

function paintAcct(msg) {
  const box = $("acct");
  if (!box) {
    return;
  }
  box.classList.toggle("hid", !clOn());
  if (!clOn()) {
    return;
  }
  const u = clUser();
  const inn = clSignedIn();
  box.classList.toggle("in", inn);
  if (inn) {
    $("acn").textContent = (u && u.name) || "Signed in";
    $("ace").textContent = (u && u.email) || "";
    const last = +LS.get("clLast", "0");
    const ago = t => {
      const m = Math.round((Date.now() - t) / 6e4);
      return m < 1 ? "just now" : m < 60 ? m + " min ago" : m < 1440 ? Math.round(m / 60) + " h ago" : Math.round(m / 1440) + " d ago";
    };
    $("acs").textContent = msg || (!navigator.onLine ? "Offline. Changes sync when you’re back online." : last ? "Synced " + ago(last) + (clDirty() ? ". New changes waiting." : ".") : "Not synced yet.");
  } else {
    $("acs").textContent = msg || "";
    gButton();
  }
}
$("acsync").onclick = () => cloudSync();
$("acout").onclick = async () => {
  if (!await uiConfirm("Sign out?", "Your progress stays on this device and in your account. This device stops syncing until you sign in again.", { ok: "Sign out", zi: "出" })) {
    return;
  }
  try {
    await cloudSync(true);
  }
  catch (e) {
  }
  try {
    await api("POST", "/auth/logout", {});
  }
  catch (e) {
  }
  clForget();
  paintAcct("Signed out.");
  updSync();
};
$("acdel").onclick = async () => {
  if (!await uiConfirm("Delete your account?", "This removes your account and all progress stored online, for good. Progress on this device stays.", { ok: "Delete account", zi: "刪", danger: true })) {
    return;
  }
  try {
    await api("DELETE", "/me");
    clForget();
    paintAcct("Account deleted.");
  }
  catch (e) {
    paintAcct("Couldn’t delete: " + e.message);
  }
};
