/* LearnTW · The app shell: tabs (a bottom bar on a phone, a sidebar on a computer), banners, the loading screen,
   the first run and the error screen.

   - Four tabs: Today (#home), Trip (#trip: the books, each one a line), Stamps (#book) and Settings (the sheet).
     A book's page and Add a deck belong to Trip (TAB_OF in core.ts). Rides (a session, a drill, its end), the first
     run and the error screen hide the tabs.
   - Banners sit above the screen and say what happened and what to do: offline, couldn't sync, a new version, storage
     almost full. The colour strip says the kind: grey info, gold warning, red error, green good news. */

/* ---------- tabs ---------- */
function trip() {
  return home("trip");
}
/* redraws Today or Trip in place, whichever is open; any other screen is left as it is */
function redraw(): Promise<void> {
  if (!$("trip").classList.contains("hid")) {
    return home("trip");
  }
  if (!$("home").classList.contains("hid")) {
    return home();
  }
  return Promise.resolve();
}
document.querySelectorAll<HTMLElement>("#tabs [data-tab]").forEach(b => b.onclick = () => {
  const t = b.dataset.tab;
  if (t === "set") {
    openSettings();
  } else if (t === "book") {
    openBook();
  } else if (t === "trip") {
    trip();
  } else {
    home();
  }
});

/* ---------- banners ---------- */
type BannerKind = "info" | "warn" | "bad" | "ok";
function banner(id: string, kind: BannerKind, title: string, body: string, act?: { label: string; fn: () => void }) {
  const box = $("bnr");
  let el = box.querySelector<HTMLElement>('[data-b="' + id + '"]');
  if (!el) {
    el = document.createElement("div");
    el.dataset.b = id;
    box.appendChild(el);
  }
  el.className = "bn " + kind;
  el.setAttribute("role", kind === "bad" ? "alert" : "status");
  el.innerHTML = '<div class="bn-t"><b></b><span></span></div>';
  el.querySelector("b")!.textContent = title;
  el.querySelector("span")!.textContent = body;
  if (act) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "bn-a";
    b.textContent = act.label;
    b.onclick = act.fn;
    el.appendChild(b);
  }
}
function unbanner(id: string) {
  const el = $("bnr").querySelector('[data-b="' + id + '"]');
  if (el) {
    el.remove();
  }
}
function paintOnline() {
  if (navigator.onLine) {
    unbanner("off");
    return;
  }
  const acct = typeof clSignedIn === "function" && clSignedIn();
  banner("off", "info", "You’re offline", acct ? "Rides still work. Progress syncs when you’re back online." : "Rides still work. Installing a book needs a connection.");
}
addEventListener("online", paintOnline);
addEventListener("offline", paintOnline);
paintOnline();

/* ---------- loading screen and error screen ---------- */
let appReady = false;
function ready() {
  if (appReady) {
    return;
  }
  appReady = true;
  const s = $("splash");
  s.classList.add("out");
  setTimeout(() => s.classList.add("hid"), 200);
}
/* the train stopped: the app couldn't start, or a screen broke. Progress up to the last answer is already saved. */
function crash(e?: unknown) {
  ready();
  $("crp").textContent = "Something broke on this screen. Your progress up to the last word is saved." + (typeof errOn === "function" && errOn() ? " The error was sent to the app owner." : "");
  show_("crash");
  void e;
}
$("crr").onclick = () => location.reload();
$("crh").onclick = () => {
  home().catch(crash);
};
/* an error before the first screen is drawn leaves nothing to tap: show the error screen instead */
addEventListener("error", e => {
  if (!appReady && e.error) {
    crash(e.error);
  }
});
addEventListener("unhandledrejection", e => {
  if (!appReady) {
    crash(e.reason);
  }
});

/* the first screen: the first run for someone new, else Today */
async function boot() {
  const slow = setTimeout(ready, 5000);
  try {
    let n = 0;
    try {
      n = (await dbAll("decks")).length;
    }
    catch (e) {
      /* storage refused: Today says so */
    }
    if (obNeed(n)) {
      obShow();
    } else {
      await home();
    }
  }
  catch (e) {
    clearTimeout(slow);
    crash(e);
    return;
  }
  clearTimeout(slow);
  ready();
}

/* ---------- first run: welcome, pick a line, how much a day, the first ticket ---------- */
/* the six books of A Course in Contemporary Chinese, each a Taipei Metro line (src/metro.ts): zi is the line's Hanzi
   (紅), c its colour, tx its colour for text on paper, on the text on its colour */
const OB_LINES = METRO_LINES.map((m, i) => ({
  zi: m.short,
  zh: m.zh,
  en: m.en,
  c: "var(--l" + (i + 1) + ")",
  tx: "var(--l" + (i + 1) + "-tx)",
  on: m.inkOn ? "var(--on-lt)" : "var(--on-dk)",
}));
/* a book's line: ACICC Book N rides line N; any other deck takes the next colour none of your ACICC books uses, then
   they repeat. LS line@<book> (set when importing, later) wins. */
const acicc = (d: Deck) => {
  const m = /ACICC.*?Book\s*_?(\d)/i.exec(d.src || d.name);
  return m && +m[1] >= 1 && +m[1] <= METRO_BOOKS.length ? +m[1] - 1 : -1;
};
/* each book's line, as Today last worked it out from the whole list (the practice screen rides the same line) */
const deckLines = new Map<string, number>();
function lineOf(d: Deck, ds: Deck[]): number {
  const own = +LS.get("line@" + d.id, "-1");
  if (own >= 0 && own < OB_LINES.length) {
    return own;
  }
  const a = acicc(d);
  if (a >= 0) {
    return a;
  }
  const used = new Set(ds.map(acicc));
  const all = OB_LINES.map((_, i) => i);
  const free = all.filter(i => !used.has(i));
  const pool = free.length ? free : all;
  const k = ds.filter(x => acicc(x) < 0).findIndex(x => x.id === d.id);
  return pool[Math.max(0, k) % pool.length];
}
const OB_PLANS = [
  { t: "Light", n: 5 },
  { t: "Steady", n: 10 },
  { t: "Intense", n: 20 },
];
let obLine = 0;
let obPlan = 1;
/* the lesson you get on at (1 = the first station); the stations before it stay unstamped */
let obFrom = 1;
/* someone new: no books, never finished or skipped the first run, not signed in */
const obNeed = (books: number) => !books && LS.get("ob", "0") !== "1" && !(typeof clSignedIn === "function" && clSignedIn());

/* the steps in order: welcome, pick a line, where you get on, how much a day */
const OB_STEPS = ["ob1", "ob2", "obon", "ob3"] as const;
function obStep(k: number) {
  OB_STEPS.forEach((id, i) => $(id).classList.toggle("hid", i + 1 !== k));
  $("ob").dataset.step = String(k);
  scrollTo(0, 0);
  if (k === 3) {
    obOn();
  }
  if (k === 4) {
    obTicket();
  }
}
function obShow() {
  show_("ob");
  $("obcode").classList.toggle("hid", !(typeof clOn === "function" && clOn()));
  /* each line: its square, name and book, where to start, and its ends with the number of stations (MT9-First-A) */
  obOpts($("oblines"), "obl", OB_LINES.map((l, i) => {
    const b = METRO_BOOKS[i];
    const a = metroStopAt(i, 1);
    return { t: l.zh, tb: "Book " + (i + 1), s: i ? "After Book " + i : "New to Chinese? Start here", x: (a ? a.zh + " → " + a.to.zh + " · " : "") + b.stations.length + " stations", bd: l };
  }), obLine, i => {
    obLine = i;
    obFrom = 1;
    obBoard();
  });
  obBoard();
  obOpts($("obplan"), "obp", OB_PLANS.map(p => ({ t: p.t, s: p.n + " new words a day, about " + p.n + " minutes" })), obPlan, i => {
    obPlan = i;
    obTicket();
  });
  obStep(1);
}
/* the system back button on the first run: one step back; on its first step, false (the app's exit) */
function obBack(): boolean {
  if ($("obdep").disabled) {
    return true;
  }
  const k = +($("ob").dataset.step || "1");
  if (k > 1) {
    obStep(k - 1);
    return true;
  }
  return false;
}
/* a list of choices as radio buttons: a whole row is the target, the check shows the choice */
function obOpts(box: HTMLElement, name: string, items: { t: string; tb?: string; s: string; x?: string; lang?: boolean; bd?: { zi: string; c: string; on: string } }[], sel: number, on: (i: number) => void) {
  box.textContent = "";
  items.forEach((o, i) => {
    const l = document.createElement("label");
    l.className = "ob-o";
    l.innerHTML = (o.bd ? '<span class="ob-bd" aria-hidden="true"></span>' : "") + '<span class="ob-ot"><b></b><small></small></span><input type="radio"><span class="ob-ck" aria-hidden="true">' + ic("check") + "</span>";
    if (o.bd) {
      const bd = l.querySelector<HTMLElement>(".ob-bd")!;
      bd.textContent = o.bd.zi;
      bd.style.setProperty("--c", o.bd.c);
      bd.style.setProperty("--on", o.bd.on);
    }
    const t = l.querySelector("b")!;
    t.textContent = o.t;
    if (o.tb !== undefined) {
      t.lang = "zh-TW";
      const tb = document.createElement("span");
      tb.textContent = " " + o.tb;
      t.append(tb);
    }
    if (o.lang) {
      t.lang = "zh-TW";
    }
    l.querySelector("small")!.textContent = o.s;
    if (o.x) {
      const x = document.createElement("small");
      x.className = "ob-x";
      x.lang = "zh-TW";
      x.textContent = o.x;
      l.querySelector(".ob-ot")!.append(x);
    }
    const r = l.querySelector("input")!;
    r.name = name;
    r.value = String(i);
    r.checked = i === sel;
    r.onchange = () => on(i);
    box.appendChild(l);
  });
}
/* the line picked tints the first run, and the button boards it */
function obBoard() {
  setLine($("ob"), obLine);
  $("ob2n").textContent = "";
  const z = document.createElement("span");
  z.lang = "zh-TW";
  z.textContent = OB_LINES[obLine].zh;
  $("ob2n").append("Board ", z);
}
/* where you get on (MT9-First-Start): the first station, or a later one when you already know some lessons */
function obOn() {
  const li = obLine;
  const l = OB_LINES[li];
  const hd = $("obonl");
  hd.innerHTML = '<span class="ob-bd" aria-hidden="true"></span><b lang="zh-TW"></b><small></small>';
  hd.querySelector(".ob-bd")!.textContent = l.zi;
  hd.querySelector<HTMLElement>(".ob-bd")!.style.setProperty("--c", l.c);
  hd.querySelector<HTMLElement>(".ob-bd")!.style.setProperty("--on", l.on);
  hd.querySelector("b")!.textContent = l.zh;
  hd.querySelector("small")!.textContent = l.en + " · Book " + (li + 1);
  const first = metroStopAt(li, 1)!;
  obOpts($("obonw"), "obw", [
    { t: "From the first station", s: first.zh + " " + first.code + ", lesson 1" },
    { t: "I already know some lessons", s: "Pick the first lesson you want to study" },
  ], obFrom > 1 ? 1 : 0, i => {
    obFrom = i ? 2 : 1;
    obOnList();
  });
  obOnList();
}
/* the stations after the first, when you get on later: built once per choice, then only the tags and button change,
   so the keyboard focus stays on the station */
function obOnList() {
  const li = obLine;
  const later = obFrom > 1;
  const box = $("obons");
  box.classList.toggle("hid", !later);
  $("obonn2").classList.toggle("hid", !later);
  box.textContent = "";
  if (later) {
    const n = METRO_BOOKS[li].stations.length;
    obOpts(box, "obs", Array.from({ length: n - 1 }, (_, k) => {
      const sp = metroStopAt(li, k + 2)!;
      return { t: sp.zh, lang: true, s: sp.en + " · Lesson " + (k + 2) };
    }), obFrom - 2, i => {
      obFrom = i + 2;
      obOnTags();
    });
    [...box.children].forEach(r => {
      const t = document.createElement("span");
      t.className = "ob-tg";
      r.querySelector(".ob-ot")!.after(t);
    });
  }
  obOnTags();
}
function obOnTags() {
  [...$("obons").children].forEach((r, k) => {
    r.querySelector(".ob-tg")!.textContent = k + 2 < obFrom ? "Skipped" : k + 2 === obFrom ? "Start here" : "";
  });
  const sp = metroStopAt(obLine, obFrom)!;
  $("obonn").textContent = "";
  const z = document.createElement("span");
  z.lang = "zh-TW";
  z.textContent = sp.zh;
  $("obonn").append("Get on at ", z);
}
/* the first ticket: the station you get on at, on the line picked, at the pace picked */
function obTicket() {
  const l = OB_LINES[obLine];
  const p = OB_PLANS[obPlan];
  const sp = metroStopAt(obLine, obFrom)!;
  const t = $("obtk");
  t.innerHTML = '<div class="ob-tl" aria-hidden="true"></div><div class="ob-tm"><small>Next station <span lang="zh-TW">下一站</span></small><span class="st-nm"></span><span></span></div>';
  t.style.setProperty("--c", l.c);
  t.style.setProperty("--on", l.on);
  setLine(t, obLine);
  t.querySelector(".ob-tl")!.innerHTML = stopTag(sp, "big");
  stopName(t.querySelector(".st-nm")!, sp, "");
  t.querySelector(".ob-tm>span:last-child")!.textContent = l.en + ", Book " + (obLine + 1) + " · " + p.n + " new words · about " + p.n + " min";
}
const obDone = () => LS.set("ob", "1");
$("obgo").onclick = () => obStep(2);
$("ob2n").onclick = () => obStep(3);
$("ob2b").onclick = () => obStep(1);
$("obonn").onclick = () => obStep(4);
$("obonb").onclick = () => obStep(2);
$("ob3b").onclick = () => obStep(3);
/* your own Anki deck, or no book yet: the list of books under Trip */
$("obown").onclick = $("obskip").onclick = () => {
  obDone();
  trip();
};
$("obcode").onclick = () => {
  obDone();
  trip();
  $("achave").click();
};
/* Depart: install the book (it downloads once), keep the pace, and start the first ride */
$("obdep").onclick = async () => {
  const b = $("obdep");
  const st = $("obst");
  const p = OB_PLANS[obPlan];
  b.disabled = true;
  $("ob3b").disabled = true;
  $("obskip").classList.add("hid");
  LS.set("nwcap", String(p.n));
  LS.set("nn", String(p.n));
  st.textContent = "Getting the book ready…";
  try {
    await ghInstall(["ACICC_Book" + (obLine + 1) + ".apkg"], { stay: true, on: t => st.textContent = t });
    const ds = await dbAll("decks");
    if (!ds.length) {
      throw new Error("the book didn’t install");
    }
    /* got on at a later station: ride from it to the line's end; the stations before stay unstamped */
    const d = ds.find(x => acicc(x) === obLine);
    if (d && obFrom > 1) {
      const gs = [...new Set(d.cards.map(c => c.g).filter(Boolean))].sort() as string[];
      const a = gs.find(g => lessonNum(g) === obFrom);
      if (a) {
        LS.set("lr_" + d.id, a + "|" + gs[gs.length - 1]);
      }
    }
  }
  catch (e: any) {
    st.textContent = "Couldn’t get the book: " + ((e && e.message) || e) + ". Check the connection and try again.";
    b.disabled = false;
    $("ob3b").disabled = false;
    b.textContent = "Try again";
    $("obskip").classList.remove("hid");
    return;
  }
  obDone();
  b.disabled = false;
  $("ob3b").disabled = false;
  st.textContent = "";
  await home();
  const go = $("allbtn");
  if (!go.classList.contains("hid")) {
    go.click();
  }
};
