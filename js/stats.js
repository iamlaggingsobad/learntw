/* LearnTW · Audio playback, quiz modes and per-deck statistics */

/* ---------- audio ---------- */

async function getUrl(name) {
  const k = deck.id + "|" + name;
  if (urls[k]) {
    return urls[k];
  }
  const r = await dbGet("media", k);
  if (!r) {
    return null;
  }
  return urls[k] = URL.createObjectURL(new Blob([r.d], { type: r.t }));
}
const SLOW = 0.6;

async function play(rate) {
  if (!cur || !cur.c.a) {
    return;
  }
  rate = rate || 1;
  try {
    const u = await getUrl(cur.c.a);
    if (!u) {
      return;
    }
    aud.pause();
    aud.src = u;
    /* set after src (loading a new source resets the speed); keep the pitch natural so tones stay recognisable */
    aud.defaultPlaybackRate = rate;
    aud.playbackRate = rate;
    aud.preservesPitch = true;
    aud.webkitPreservesPitch = true;
    await aud.play();
  }
  catch (e) {
  }
}

/* ---------- stats ---------- */
const MODES = "hpe";
const FLD = { h: "Hanzi", p: "Pinyin", e: "English" };
const anyMode = () => MODES.split("").some(f => $("m_" + f).checked);
const modeKey = () => MODES.split("").filter(f => $("m_" + f).checked).join("") || "h";

function setModeChecks(k) {
  k = /^[hpe]{1,3}$/.test(k) ? k : "h";
  MODES.split("").forEach(f => $("m_" + f).checked = k.includes(f));
}

/* what the card shows: a = quizzed fields; "a" = audio only */

function promptOf(a, ao) {
  if (ao) {
    return "a";
  }
  if (a.includes("h")) {
    if (!a.includes("e")) {
      return "e";
    }
    if (!a.includes("p")) {
      return "p";
    }
    return "a";
  }
  return "h";
}

function usable(c, a, ao) {
  const pr = promptOf(a, ao);
  return [...a].every(f => c[f]) && (pr === "a" ? !!c.a : !!c[pr]);
}

function modeLabel(a, ao) {
  const pr = promptOf(a, ao);
  const L = [...a].map(f => f === "e" ? "English" : FLD[f].toLowerCase());
  return ((a.length === 1 && !ao && $("sb").checked) ? ["h", "p", "e"].filter(f => f !== a).map(f => FLD[f]).join(" + ") + " shown" : pr === "a" ? "Audio only" : FLD[pr === "h" ? "h" : pr] + " shown") + " → type " + L.join(" + ") + (L.length > 1 ? " (all must be right)" : "");
}

/* progress is kept separately for each mode; old shared progress is used as the starting point for single modes */
const MP = (p, m) => ((p.m || (p.m = {}))[m] || (p.m[m] = {}));
const getRec = (p, m, i) => MP(p, m)[i] || (m.length === 1 && p.c && p.c[i] ? p.c[i] : null);

/* sentence mode: the same quiz engine, but each card stands for its example sentence (Chinese, pinyin, English).
   Its progress is kept under its own "s:" mode keys, separate from word progress. */
const sCard = c => ({ h: c.x || "", p: c.xp || "", e: c.xe || "", x: "", g: c.g || "", a: "" });
const viewOf = (d, sent) => sent ? d.cards.map(sCard) : d.cards;
const isSent = () => !!($("sm") && $("sm").checked);

function stats(d, p, m, key, sent) {
  const now = Date.now();
  const s = { n: 0, l: 0, r: 0, m: 0, due: 0, s: 0, ok: 0, tot: 0 };
  viewOf(d, sent).forEach((k, i) => {
    if (!usable(k, m, false) || !inL(k, d) || !wordOn(k, m, false, sent)) {
      return;
    }
    s.tot++;
    const c = getRec(p, key || m, i);
    if (!c) {
      s.n++;
      return;
    }
    s.s += c.s;
    s.ok += c.r;
    if (c.b <= 2) {
      s.l++;
    } else if (c.b <= 4) {
      s.r++;
    } else {
      s.m++;
    }
    if (c.d <= now) {
      s.due++;
    }
  });
  return s;
}
const logs = async () => {
  const a = await dbAll("log");
  const m = {};
  a.forEach(x => m[x.id] = x);
  return m;
};

function streak(m) {
  let n = 0;
  let d = new Date();
  if (!(m[d.toLocaleDateString("sv")] || {}).n) {
    d = new Date(Date.now() - DAY);
  }
  while ((m[d.toLocaleDateString("sv")] || {}).n) {
    n++;
    d = new Date(d.getTime() - DAY);
  }
  return n;
}
const pct = (a, b) => b ? Math.round(100 * a / b) + "%" : "–";

function updSync() {
  const el = $("sync");
  if (!el) {
    return;
  }
  el.onclick = null;
  if (typeof clSignedIn !== "function" || !clSignedIn()) {
    /* not signed in: once you've been studying a while (2+ stamps) and have no recent backup, a quiet reminder that links to Settings */
    const bk = +LS.get("bkLast", "0");
    const studied = Object.keys(stampsGot()).length >= 2;
    if (studied && Date.now() - bk > 14 * 864e5) {
      el.textContent = (typeof clOn === "function" && clOn() ? "Your progress is only saved in this browser. Sign in, or save a backup, in Settings." : "Your progress is only saved in this browser. Save a backup in Settings.");
      el.className = "pv c stale nudge";
      el.onclick = () => openSettings();
    } else {
      el.classList.add("hid");
    }
    return;
  }
  const last = +LS.get("clLast", "0");
  const edit = +LS.get("lastEdit", "0");
  const off = !navigator.onLine;
  const dirty = edit > last;
  const where = "your account";
  const ago = t => {
    const m = Math.round((Date.now() - t) / 6e4);
    return m < 1 ? "just now" : m < 60 ? m + " min ago" : m < 1440 ? Math.round(m / 60) + " h ago" : Math.round(m / 1440) + " d ago";
  };
  el.textContent = (off ? "Offline. " : "") + (last ? "Last synced with " + where + " " + ago(last) + "." : "Not synced with " + where + " yet.") + (dirty ? " You have unsaved changes." : "");
  el.className = "pv c" + (dirty || off ? " stale" : "");
}
addEventListener("online", updSync);
addEventListener("offline", updSync);
