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
/* the six books of A Course in Contemporary Chinese, each a metro line in a traditional colour */
const OB_LINES = [
  { zi: "柳", nm: "柳綠", c: "var(--l1)", on: "var(--on-ln)" },
  { zi: "藤", nm: "藤黃", c: "var(--l2)", on: "var(--on-l2)" },
  { zi: "朱", nm: "朱砂", c: "var(--l3)", on: "var(--on-ln)" },
  { zi: "石", nm: "石青", c: "var(--l4)", on: "var(--on-ln)" },
  { zi: "檀", nm: "紫檀", c: "var(--l5)", on: "var(--on-ln)" },
  { zi: "墨", nm: "墨", c: "var(--l6)", on: "var(--paper)" },
];
/* a book's line: ACICC Book N rides line N; any other deck takes the next colour none of your ACICC books uses, then
   they repeat. LS line@<book> (set when importing, later) wins. */
const acicc = (d: Deck) => {
  const m = /ACICC.*?Book\s*_?(\d)/i.exec(d.src || d.name);
  return m && +m[1] >= 1 && +m[1] <= 6 ? +m[1] - 1 : -1;
};
/* each book's line, as Today last worked it out from the whole list (the practice screen rides the same line) */
const deckLines = new Map<string, number>();
function lineOf(d: Deck, ds: Deck[]): number {
  const own = +LS.get("line@" + d.id, "-1");
  if (own >= 0 && own < 6) {
    return own;
  }
  const a = acicc(d);
  if (a >= 0) {
    return a;
  }
  const used = new Set(ds.map(acicc));
  const free = [0, 1, 2, 3, 4, 5].filter(i => !used.has(i));
  const pool = free.length ? free : [0, 1, 2, 3, 4, 5];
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
/* someone new: no books, never finished or skipped the first run, not signed in */
const obNeed = (books: number) => !books && LS.get("ob", "0") !== "1" && !(typeof clSignedIn === "function" && clSignedIn());

function obStep(k: number) {
  [1, 2, 3].forEach(i => $("ob" + i)!.classList.toggle("hid", i !== k));
  $("ob").dataset.step = String(k);
  scrollTo(0, 0);
  if (k === 3) {
    obTicket();
  }
}
function obShow() {
  show_("ob");
  $("obcode").classList.toggle("hid", !(typeof clOn === "function" && clOn()));
  obOpts($("oblines"), "obl", OB_LINES.map((l, i) => ({ t: l.nm + " line", s: i ? "Book " + (i + 1) + ", after Book " + i : "Book 1, new to Chinese", bd: l })), obLine, i => obLine = i);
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
function obOpts(box: HTMLElement, name: string, items: { t: string; s: string; bd?: { zi: string; c: string; on: string } }[], sel: number, on: (i: number) => void) {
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
    l.querySelector("b")!.textContent = o.t;
    l.querySelector("small")!.textContent = o.s;
    const r = l.querySelector("input")!;
    r.name = name;
    r.value = String(i);
    r.checked = i === sel;
    r.onchange = () => on(i);
    box.appendChild(l);
  });
}
/* the first ticket: lesson 1 of the line picked, at the pace picked */
function obTicket() {
  const l = OB_LINES[obLine];
  const p = OB_PLANS[obPlan];
  const t = $("obtk");
  t.innerHTML = '<div class="ob-tl" aria-hidden="true"><span></span><b>01</b><small>Lesson 1</small></div><div class="ob-tm"><small>Next station 下一站</small><b>Lesson 1</b><span></span></div>';
  t.style.setProperty("--c", l.c);
  t.style.setProperty("--on", l.on);
  t.querySelector(".ob-tl span")!.textContent = l.zi;
  t.querySelector(".ob-tm span")!.textContent = l.nm + " line, Book " + (obLine + 1) + " · " + p.n + " new words · about " + p.n + " min";
}
const obDone = () => LS.set("ob", "1");
$("obgo").onclick = () => obStep(2);
$("ob2n").onclick = () => obStep(3);
$("ob2b").onclick = () => obStep(1);
$("ob3b").onclick = () => obStep(2);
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
    if (!(await dbAll("decks")).length) {
      throw new Error("the book didn’t install");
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
