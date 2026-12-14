/* LearnTW · Home screen, calendar and the deck screen */

/* ---------- activity calendar: month view, with a whole-year view ---------- */
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const pad2 = (n: number) => String(n).padStart(2, "0");
const dkey = (y: number, mo: number, d: number) => y + "-" + pad2(mo + 1) + "-" + pad2(d);
/** the calendar's state: year, month, v the view ("m" month, "y" year), sel the day tapped, exp opened out to the
    whole month; L and g the log and goal it was last painted with */
interface CalState {
  y: number;
  m: number;
  v: "m" | "y";
  sel: string | null;
  exp?: boolean;
  L?: Record<string, LogDay>;
  g?: number;
}
let cal: CalState = { y: new Date().getFullYear(), m: new Date().getMonth(), v: "m", sel: null };

function calLabel() {
  const x = !!cal.exp;
  $("calh").textContent = x ? "Calendar" : "This week";
  const t = $("calt");
  t.setAttribute("aria-expanded", x);
  t.title = t.ariaLabel = x ? "Back to this week" : "Show the full calendar";
  $("hm").classList.toggle("collapsed", !x);
}

function paintCal(L: Record<string, LogDay>, goal: number, dir?: number) {
  cal.L = L;
  cal.g = goal;
  calLabel();
  const el = $("hm");
  const now = new Date();
  const tk = dkey(now.getFullYear(), now.getMonth(), now.getDate());
  const g = Math.max(1, goal);
  const shade = (n: number) => {
    if (!n) {
      return "";
    }
    const a = Math.min(1, .2 + .8 * n / g);
    return "background:color-mix(in srgb,var(--ac) " + Math.round(a * 100) + "%,var(--card));";
  };
  const info = (k: string): { n: number; ok?: number } => L[k] || { n: 0, ok: 0 };
  const off = (y: number, mo: number) => (new Date(y, mo, 1).getDay() + 6) % 7;
  const dim = (y: number, mo: number) => new Date(y, mo + 1, 0).getDate();
  const sum = (y: number, mo?: number) => {
    let n = 0;
    let ok = 0;
    let days = 0;
    for (let q = mo == null ? 0 : mo; q < (mo == null ? 12 : mo + 1); q++) {
      for (let d = 1; d <= dim(y, q); d++) {
        const r = info(dkey(y, q, d));
        if (r.n) {
          n += r.n;
          ok += r.ok || 0;
          days++;
        }
      }
    }
    return { n, ok, days };
  };
  const nav = (t: string, lab: string, fn: () => void) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "cal-n";
    b.textContent = t;
    b.setAttribute("aria-label", lab);
    b.onclick = fn;
    return b;
  };
  const step = (d: number) => {
    if (cal.v === "y") {
      cal.y += d;
    } else {
      cal.m += d;
      if (cal.m < 0) {
        cal.m = 11;
        cal.y--;
      }
      if (cal.m > 11) {
        cal.m = 0;
        cal.y++;
      }
    }
    cal.sel = null;
    paintCal(L, goal, d);
  };
  el.textContent = "";
  const top = document.createElement("div");
  top.className = "cal-x";
  const topIn = document.createElement("div");
  top.appendChild(topIn);
  const hd = document.createElement("div");
  hd.className = "cal-h";
  const tt = document.createElement("button");
  tt.type = "button";
  tt.className = "cal-t";
  tt.textContent = cal.v === "y" ? String(cal.y) : MONTHS[cal.m] + " " + cal.y;
  tt.title = cal.v === "y" ? "Back to the month" : "Show the whole year";
  tt.onclick = () => {
    cal.v = cal.v === "y" ? "m" : "y";
    cal.sel = null;
    paintCal(L, goal, 0);
  };
  hd.append(tt);
  const isNow = cal.y === now.getFullYear() && (cal.v === "y" || cal.m === now.getMonth());
  if (!isNow) {
    const td = document.createElement("button");
    td.type = "button";
    td.className = "cal-td";
    td.textContent = "Today";
    td.onclick = () => {
      const d = (cal.y * 12 + cal.m) < (now.getFullYear() * 12 + now.getMonth()) ? 1 : -1;
      cal.y = now.getFullYear();
      cal.m = now.getMonth();
      cal.v = "m";
      cal.sel = null;
      paintCal(L, goal, d);
    };
    hd.append(td);
  }
  hd.append(nav("‹", cal.v === "y" ? "Previous year" : "Previous month", () => step(-1)), nav("›", cal.v === "y" ? "Next year" : "Next month", () => step(1)));
  topIn.appendChild(hd);
  el.appendChild(top);
  const bot = document.createElement("div");
  bot.className = "cal-x";
  const sm = document.createElement("div");
  sm.className = "cal-s";
  bot.appendChild(sm);
  if (cal.v === "y") {
    const grid = document.createElement("div");
    grid.className = "cal-y" + (dir ? " slide" + (dir > 0 ? "r" : "l") : "");
    for (let q = 0; q < 12; q++) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "cal-m" + (cal.y === now.getFullYear() && q === now.getMonth() ? " cur" : "");
      b.setAttribute("aria-label", MONTHS[q] + " " + cal.y);
      const t = document.createElement("b");
      t.textContent = MONTHS[q].slice(0, 3);
      const mg = document.createElement("div");
      mg.className = "mg";
      let h = "";
      for (let z = 0; z < off(cal.y, q); z++) {
        h += '<i class="z"></i>';
      }
      for (let d = 1; d <= dim(cal.y, q); d++) {
        const k = dkey(cal.y, q, d);
        h += '<i class="' + (k === tk ? "td" : "") + '" style="' + shade(info(k).n) + '"></i>';
      }
      mg.innerHTML = h;
      b.append(t, mg);
      b.onclick = () => {
        cal.m = q;
        cal.v = "m";
        cal.sel = null;
        paintCal(L, goal, 0);
      };
      grid.append(b);
    }
    el.append(grid);
    const t = sum(cal.y);
    sm.innerHTML = t.n ? "<b>" + t.n + "</b> " + (t.n === 1 ? "answer" : "answers") + " on <b>" + t.days + "</b> " + (t.days === 1 ? "day" : "days") + " in " + cal.y + " · " + pct(t.ok, t.n) + " correct" : "No practice recorded in " + cal.y + " yet.";
    el.append(bot);
    return;
  }
  const w = document.createElement("div");
  w.className = "cal-w";
  WD.forEach(x => {
    const s2 = document.createElement("span");
    s2.textContent = x;
    w.append(s2);
  });
  el.append(w);
  /* whole weeks, Monday first, with the neighbouring months' days in pencil so the current week is always complete */
  const first = new Date(cal.y, cal.m, 1, 12);
  const start = new Date(first.getTime() - off(cal.y, cal.m) * DAY);
  const cells: Date[] = [];
  for (let k = 0;; k++) {
    const d = new Date(start.getTime() + k * DAY);
    if (k % 7 === 0 && k > 0 && (d.getMonth() !== cal.m)) {
      break;
    }
    cells.push(d);
  }
  const rows = cells.length / 7;
  const ti = cells.findIndex(d => dkey(d.getFullYear(), d.getMonth(), d.getDate()) === tk);
  const clip = document.createElement("div");
  clip.className = "cal-clip";
  clip.style.cssText = "--rows:" + rows + ";--wk:" + (ti >= 0 ? Math.floor(ti / 7) : 0);
  const gr = document.createElement("div");
  gr.className = "cal-g" + (dir ? " slide" + (dir > 0 ? "r" : "l") : "");
  cells.forEach(dt => {
    const k = dkey(dt.getFullYear(), dt.getMonth(), dt.getDate());
    const r = info(k);
    const adj = dt.getMonth() !== cal.m;
    const b = document.createElement("button");
    b.type = "button";
    const d = dt.getDate();
    b.className = "cd" + (r.n ? " on" : "") + (adj ? " adj" : "") + (k === tk ? " td" : "") + (k > tk ? " fut" : "") + (k === cal.sel ? " sel" : "");
    b.textContent = d as unknown as string;
    if (r.n) {
      const a = Math.min(1, .28 + .72 * r.n / g) * (adj ? .45 : 1);
      b.style.cssText = "--o:" + a.toFixed(2) + ";--r:" + ((d * 37 % 7) - 3) + "deg;" + (a > .7 ? "color:var(--onac);" : "");
    }
    b.setAttribute("aria-label", k + ": " + r.n + " answers");
    if (adj) {
      b.tabIndex = -1;
    }
    b.onclick = () => {
      if (adj || !cal.exp) {
        return;
      }
      cal.sel = cal.sel === k ? null : k;
      paintCal(L, goal, 0);
    };
    gr.append(b);
  });
  clip.appendChild(gr);
  el.append(clip);
  if (cal.sel) {
    const r = info(cal.sel);
    const dt = new Date(cal.sel + "T12:00:00");
    sm.innerHTML = "<b>" + dt.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" }) + "</b><br>" + (r.n ? r.n + " answered · " + pct(r.ok || 0, r.n) + " correct" : "No practice this day.");
  } else {
    const t = sum(cal.y, cal.m);
    sm.innerHTML = t.n ? "<b>" + t.n + "</b> " + (t.n === 1 ? "answer" : "answers") + " on <b>" + t.days + "</b> " + (t.days === 1 ? "day" : "days") + " this month · " + pct(t.ok, t.n) + " correct<br>Tap a day for details." : "No practice recorded this month.";
  }
  el.append(bot);
}

/* Today, or with to "trip" the Trip tab: both are drawn together, they share the list of books */
async function home(to?: "trip") {
  show_(to === "trip" ? "trip" : "home");
  updSync();
  lr = null;
  let ds;
  try {
    ds = await dbAll("decks");
  }
  catch (e) {
    $("today").textContent = "Storage isn’t available in this browser, so progress can’t be saved. Try Chrome, Edge or Firefox.";
    return;
  }
  const m = await logs();
  const t = m[today()] || { n: 0, ok: 0 };
  const mk = LS.get("mode", "h");
  const goal = Math.max(1, +LS.get("goal", "20") || 20);
  $("today").innerHTML = ds.length ? `<div class="goal"><div class="gl"><i style="width:${Math.min(100, 100 * t.n / goal)}%"></i></div><div class="gt" id="gset" title="Tap to change your daily goal">${t.n >= goal ? '<span class="mini-st">達</span>' : ""}<span>${t.n >= goal ? "Goal reached · " : ""}<b>${t.n}</b> / ${goal} answers today${t.n ? " · " + pct(t.ok, t.n) + " right" : ""}</span></div></div>` : '<span id="gset"></span>';
  $("gset")!.onclick = async () => {
    const r = await uiPrompt("Daily goal", "How many answers a day? Reaching it earns the 達 stamp.", goal, { type: "number", zi: "達" });
    const v = Math.round(+r!);
    if (r != null && v > 0) {
      LS.set("goal", String(v));
      home();
    }
  };
  paintCal(m, goal);
  {
    const now = new Date();
    $("tkstub").innerHTML = stampSVG({ shape: "circle", ink: "red", big: String(now.getDate()), label: MONTHS[now.getMonth()], date: now.toLocaleDateString("en", { weekday: "long" }), rot: -8 }) + `<div class="tix-st"><span><span class="zi">連</span><b>${streak(m)}</b></span><small>day streak</small></div>`;
  }
  $("decks").innerHTML = "";
  const dueList: { id: string; due: number }[] = [];
  const newCount: Record<string, number> = {};
  setTimeout(() => {
    if (!ghInst) {
      ghNewDecks();
    }
  }, 50);
  const P = new Map((await Promise.all(ds.map(d => dbGet("prog", d.id)))).map((x, i) => [ds[i].id, x || { id: ds[i].id, c: {} }]));
  const pre = { m, ds, P };
  for (const d of ds) {
    const mkd = LS.get("mode@" + d.id, mk);
    const p = P.get(d.id)!;
    const s = stats(d, p, /^[hpe]{1,3}$/.test(mkd) ? mkd : "h");
    const el = document.createElement("div");
    if (s.due > 0) {
      dueList.push({ id: d.id, due: s.due });
    }
    newCount[d.id] = s.n;
    el.className = "deck";
    el.tabIndex = 0;
    el.setAttribute("role", "button");
    const tot = s.tot || 1;
    const ls = lessonStamps(d, p);
    const gotS = stampsGot();
    const dn = ls.filter(o => o.ok && gotS[o.id]);
    const lst = dn[dn.length - 1];
    const nxt = ls.find(o => !(o.ok && gotS[o.id]));
    const icon = lst ? stampSVG({ shape: "circle", ink: "black", big: zhNum(lst.num), rot: hashRot(lst.id) }) : `<span class="lslot">${nxt ? nxt.num : "✓"}</span>`;
    const prog_ = ls.length ? (dn.length + " of " + ls.length + " lessons stamped") : (s.m + " of " + tot + " mastered");
    el.innerHTML = `<span class="dk-st">${icon}</span><div class="nm"><b></b><span class="due">${s.due ? "<em>" + s.due + " due</em> · " : ""}${s.n} new · ${prog_}</span></div>${ic("chev")}`;
    el.onkeydown = e => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openDeck(d.id);
      }
    };
    el.classList.add("stg");
    el.style.setProperty("--i", $("decks").children.length);
    el.querySelector("b")!.textContent = prettyDeck(d.name);
    el.onclick = () => openDeck(d.id);
    $("decks").appendChild(el);
  }
  {
    const N = dueList.reduce((a, x) => a + x.due, 0);
    const b = $("allbtn");
    const pk = $("tkl");
    chain = [];
    $("ticket").classList.toggle("hid", !ds.length);
    const last = ds.find(d => d.id === LS.get("lastDeck", "") && newCount[d.id] > 0) || ds.find(d => newCount[d.id] > 0);
    /* the book and lesson that new words come from next, e.g. "Book 1, Lesson 2" */
    const nextUp = last ? prettyDeck(last.name) + nextLesson(last, P.get(last.id)!, mk) : "";
    $("tkn").textContent = "";
    pk.classList.add("hid");
    /* the book the ticket comes from, one tap away: its side trips (tone drill, measure words) are on its page */
    const tb = $("tkbk");
    const cb = last || ds.find(d => d.id === LS.get("lastDeck", "")) || ds[0];
    tb.classList.toggle("hid", !cb);
    if (cb) {
      tb.textContent = "Open " + prettyDeck(cb.name);
      tb.onclick = () => openDeck(cb.id);
    }
    if (N > 0) {
      /* name the books and lessons the reviews come from, so it's clear why an old lesson comes back */
      const byDeck = new Map(ds.map(d => [d.id, d]));
      const where = dueList.map(x => {
        const d = byDeck.get(x.id)!;
        const lsn = lessonSpan(dueGroups(d, P.get(d.id)!, mk), d);
        return prettyDeck(d.name) + (lsn ? (dueList.length > 1 ? " (" + lsn + ")" : ", " + lsn) : "");
      });
      $("tkt").textContent = "Study today";
      $("tks").textContent = N + " review" + (N === 1 ? "" : "s") + " due: " + where.join(", ");
      if (nextUp) {
        $("tkn").textContent = "New words after that: " + nextUp;
      }
      b.innerHTML = "<span>Start reviews</span>" + ic("arrow");
      b.onclick = () => {
        chain = dueList.map(x => x.id);
        runChain();
      };
      b.classList.remove("hid");
    } else if (last) {
      $("tkt").textContent = "Learn new words";
      $("tks").textContent = "Reviews all done. Next up: " + nextUp;
      b.innerHTML = "<span>Start</span>" + ic("arrow");
      b.onclick = async () => {
        const n = nextNew(last, P.get(last.id)!, mk);
        if (n && n.moved && n.g) {
          LS.set("lr_" + last.id, (n.a === n.b ? n.g : n.a) + "|" + n.g);
          toast(lessonName(n.a, last) + " has no new words left. On to " + lessonName(n.g, last) + ".", 2600);
        }
        await openDeck(last.id);
        fromHome = true;
        start();
      };
      b.classList.remove("hid");
      /* a way to pick another lesson without hunting for it: opens the book on its lesson picker */
      pk.classList.toggle("hid", !lessonSpan(last.cards.map(k => k.g), last));
      pk.onclick = async () => {
        await openDeck(last.id);
        const r = $("lrow");
        if (r && !r.classList.contains("hid")) {
          r.scrollIntoView({ block: "center" });
        }
      };
    } else {
      $("tkt").textContent = "All done for today";
      $("tks").textContent = "Come back tomorrow for your next reviews.";
      b.classList.add("hid");
    }
    $("tkn").classList.toggle("hid", !$("tkn").textContent);
  }
  if (LS.get("stampsInit", "0") !== "1") {
    checkStamps(pre).then(() => {
      LS.set("stampsInit", "1");
      paintBookRow(pre);
    });
  } else {
    paintBookRow(pre);
  }
  if (!ds.length) {
    $("decks").innerHTML = `<div class="empty"><svg class="seal lg" aria-hidden="true"><use href="#logo"/></svg><b>No books yet</b>Install a book below, or import an Anki deck.<br><button class="btn" type="button" id="empt">${ic("plus")}Add a deck</button></div>`;
    $("empt")!.onclick = () => $("new").click();
    $("today").innerHTML = `<div class="empty"><svg class="seal lg" aria-hidden="true"><use href="#logo"/></svg><b>Welcome to LearnTW</b>Pick a book to ride: each one is a line, each lesson a station.<br><button class="btn" type="button" id="emptt">${ic("map")}Choose a line</button></div>`;
    $("emptt")!.onclick = () => trip();
  }
}

async function openDeck(id: string) {
  fromHome = false;
  deck = (await dbGet("decks", id))!;
  /* a book installed before v1.4.0 gets its word types and names (once; in the background) */
  if (!(deck.mv! >= META_V)) {
    deckMetaAll().then(() => {
      if (deck && deck.id === id && !$("dk").classList.contains("hid")) {
        renderDeck();
      }
    }).catch(() => {
    });
  }
  prog = (await dbGet("prog", id)) || { id, c: {} };
  logM = await logs();
  show_("dk");
  LS.set("lastDeck", id);
  $("dt").textContent = prettyDeck(deck!.name);
  setModeChecks(bookGet("mode", "h"));
  $("n").value = bookGet("n", "20");
  $("nn").value = bookGet("nn", "10");
  $("ao").checked = LS.get("ao", "0") === "1";
  $("ln").checked = LS.get("ln", "1") === "1";
  $("si").checked = LS.get("si", "1") === "1";
  setupLessons();
  syncLn();
  $("ap").checked = LS.get("ap", "1") === "1";
  $("rf").checked = LS.get("rf", "1") === "1";
  $("sb").checked = LS.get("sb", "1") === "1";
  $("sx").checked = LS.get("sx", "1") === "1";
  $("sm").checked = LS.get("sm", "0") === "1";
  $("rb").checked = LS.get("rb", "1") === "1";
  $("pk").checked = LS.get("pk", "0") === "1";
  $("aa").checked = LS.get("aa", "1") === "1";
  renderDeck();
}
const PNL_DEF: Record<string, string> = { ov: "1", act: "0", trk: "0" };

function paintPanels(anim: boolean) {
  document.querySelectorAll<HTMLElement>("#stx .pnl").forEach(p => {
    const k = p.dataset.k!;
    const o = LS.get("pnl:" + k, PNL_DEF[k] || "1") === "1";
    const t = p.querySelector<HTMLElement>(".pnl-t")!;
    if (!anim) {
      const x = p.querySelector<HTMLElement>(".pnl-x")!;
      x.style.transition = "none";
      requestAnimationFrame(() => requestAnimationFrame(() => x.style.transition = ""));
    }
    p.classList.toggle("shut", !o);
    t.setAttribute("aria-expanded", o);
    t.title = o ? "Hide" : "Show";
    if (!t._on) {
      t._on = 1;
      t.onclick = () => {
        LS.set("pnl:" + k, LS.get("pnl:" + k, PNL_DEF[k] || "1") === "1" ? "0" : "1");
        paintPanels(true);
      };
    }
  });
}

function paintStatsOpen(anim: boolean) {
  const o = LS.get("statsOpen", "1") === "1";
  const x = $("stx");
  if (!anim) {
    x.style.transition = "none";
    requestAnimationFrame(() => x.style.transition = "");
  }
  x.classList.toggle("shut", !o);
  $("stt").setAttribute("aria-expanded", o);
  $("stt").title = o ? "Hide statistics" : "Show statistics";
}

function renderDeck() {
  syncSt();
  const m = modeKey();
  const sent = isSent();
  const key = (sent ? "s:" : "") + m;
  const s = stats(deck!, prog!, m, key, sent);
  const tot = s.tot || 1;
  $("mcap").classList.toggle("hid", m.length === 1 && !$("ao").checked && !sent);
  $("mcap").textContent = modeLabel(m, $("ao").checked) + (sent ? (s.tot ? "  ·  sentences" : "  ·  no sentences found: re-import this deck so its sentences, translations and pinyin load (your progress is kept)") : "");
  paintWeak(sent, m, key);
  mwPaint();
  paintLessonStrip();
  paintStatsOpen(false);
  requestAnimationFrame(() => paintPanels(false));
  $("ovm").textContent = pct(s.ok, s.s) + " accuracy";
  $("sts").innerHTML = (s.due ? "<em>" + s.due + " due</em> · " : "") + pct(s.ok, s.s) + " accuracy · " + s.m + " mastered";
  $("dg").innerHTML = [["Due now", s.due, s.due > 0], ["Accuracy", pct(s.ok, s.s)], ["New", s.n], ["Learning", s.l], ["Reviewing", s.r], ["Mastered", s.m]].map(([l, v, h]) => `<div class="lr${h ? " hot" : ""}"><span>${l}</span><i></i><b>${v}</b></div>`).join("");
  $("dbar").innerHTML = `<i style="width:${100 * s.m / tot}%;background:var(--ok)"></i><i style="width:${100 * s.r / tot}%;background:var(--warn)"></i><i style="width:${100 * s.l / tot}%;background:var(--ac)"></i>`;
  {
    const goal = Math.max(1, +LS.get("goal", "20") || 20);
    const ds = [...Array(14)].map((_, i) => new Date(addDays(Date.now(), i - 13)));
    const fmt = (d: Date) => d.toLocaleDateString("en", { day: "numeric", month: "short" });
    const tot14 = ds.reduce((a, d) => a + ((logM[d.toLocaleDateString("sv")] || { n: 0 }).n || 0), 0);
    $("actm").textContent = tot14 + " in 14 days";
    $("dch").innerHTML = ds.map((d, i) => {
      const k = d.toLocaleDateString("sv");
      const n = (logM[k] || { n: 0 }).n;
      const a = Math.min(1, .28 + .72 * n / goal);
      return `<span class="cd${n ? " on" : ""}${i === 13 ? " td" : ""}" title="${k}: ${n} answers" style="${n ? "--o:" + a.toFixed(2) + ";--r:" + ((d.getDate() * 37 % 7) - 3) + "deg;" : ""}">${n ? "" : "·"}</span>`;
    }).join("") + `<div class="act-f" style="grid-column:1/-1"><span>${fmt(ds[0])}</span><span>${tot14} answers in 14 days</span><span>Today</span></div>`;
  }
  {
    const sd = new Date();
    sd.setHours(0, 0, 0, 0);
    const f = [0, 0, 0, 0, 0, 0, 0];
    viewOf(deck!, sent).forEach((k, i) => {
      if (!usable(k, m, false) || !inL(k, deck!)) {
        return;
      }
      const c = getRec(prog!, key, i);
      if (!c) {
        return;
      }
      const d = dayDiff(sd.getTime(), c.d);
      if (d < 7) {
        f[Math.max(0, d)]++;
      }
    });
    $("dfc").innerHTML = `<table class="tt"><tr>${f.map((n, i) => `<th>${i ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(addDays(sd.getTime(), i)).getDay()] : "Today"}</th>`).join("")}</tr><tr>${f.map((n, i) => `<td class="${n ? (i === 0 ? "hot" : "") : "z"}">${n}</td>`).join("")}</tr></table>`;
  }
  const w: [Card, Rec][] = [];
  viewOf(deck!, sent).forEach((k, i) => {
    const c = getRec(prog!, key, i);
    if (c && c.w > 0) {
      w.push([k, c]);
    }
  });
  w.sort((x, y) => y[1].w - x[1].w);
  const W = w.slice(0, 60);
  $("dw").innerHTML = W.length ? "<section class='trk sblk pnl' data-k='trk'><button class='sb-h pnl-t' type='button' aria-expanded='false'><b>Trickiest " + (sent ? "sentences" : "words") + "</b><small>" + w.length + " missed</small><svg class='i pnl-c'><use href='#i-chev'/></svg></button><div class='pnl-x'><div><div class='trk-l'></div></div></div></section>" : "";
  W.forEach(([k, c], wi) => {
    const r = document.createElement("div");
    r.className = "tw stg";
    r.style.setProperty("--i", wi);
    const h = document.createElement("span");
    h.className = "tw-h";
    h.lang = "zh-TW";
    h.appendChild(rubyNode(k.h, k.p) || document.createTextNode(k.h));
    const e = document.createElement("span");
    e.className = "tw-e";
    e.textContent = (rubyNode(k.h, k.p) ? "" : k.p + "  ") + k.e;
    const n = document.createElement("span");
    n.className = "tw-c";
    n.title = "Missed " + c.w + "×" + (c.tw ? " (" + c.tw + " for tones)" : "") + (c.w >= LEECH ? ". Leech: paused for 3 days" : "");
    n.innerHTML = (c.w >= LEECH ? '<span class="lc" aria-label="leech">難</span>' : '<span class="zi">錯</span>') + "<span>" + c.w + "×</span>";
    r.append(h, e, n);
    $("dw").querySelector(".trk-l")!.appendChild(r);
  });
  paintTrk(W.length);
}

/* show three, then open the rest in its own scroll area */

function paintTrk(n: number) {
  const l = document.querySelector<HTMLElement>("#dw .trk-l");
  if (!l) {
    return;
  }
  const rows = [...l.children] as HTMLElement[];
  requestAnimationFrame(() => {
    const cap = rows.slice(0, 3).reduce((a, r) => a + r.offsetHeight, 0) || 9999;
    l.style.setProperty("--cap", cap + "px");
    l.style.setProperty("--full", l.scrollHeight + "px");
    if (n <= 3) {
      return;
    }
    l.classList.add("has-more");
    const b = document.createElement("button");
    b.type = "button";
    b.className = "ob trk-m";
    b.setAttribute("aria-expanded", "false");
    const lab = (o: boolean) => b.innerHTML = "<span>" + (o ? "Show fewer" : "Show all " + n) + "</span>" + ic("chev");
    lab(false);
    b.onclick = () => {
      const o = !l.classList.contains("all");
      l.classList.toggle("all", o);
      b.setAttribute("aria-expanded", o);
      lab(o);
      if (!o) {
        l.scrollTop = 0;
      }
    };
    l.after(b);
  });
}

/* where the next new word comes from. If the lessons picked on that book have none left, the next lesson that has some
   (so "Just Lesson 1" moves on to Lesson 2 once Lesson 1 is all started). */

function nextNew(d: Deck, p: Prog, mk: string): { g: string; moved: false } | { g: string; moved: true; a: string; b: string } | null {
  try {
    const mkd = LS.get("mode@" + d.id, mk);
    const m = /^[hpe]{1,3}$/.test(mkd) ? mkd : "h";
    const r = LS.get("lr_" + d.id, "").split("|");
    const a = r[0] || "";
    const b = r[1] || a;
    const inR = (g: string | undefined) => !a || !g || (g >= a && g <= b);
    const fresh = d.cards.map((c, i) => ({ c, i })).filter(x => usable(x.c, m, false) && wordOn(x.c, m, false, false) && !getRec(p, m, x.i));
    if (!fresh.length) {
      return null;
    }
    const inside = fresh.find(x => inR(x.c.g));
    if (inside) {
      return { g: inside.c.g || "", moved: false };
    }
    const gs = fresh.map(x => x.c.g).filter(Boolean).sort() as string[];
    const g = gs.find(x => x > b) || gs[0] || "";
    return { g, moved: true, a, b };
  }
  catch (e) {
    return null;
  }
}

function nextLesson(d: Deck, p: Prog, mk: string) {
  const n = nextNew(d, p, mk);
  const ln = n && lessonName(n.g, d);
  return ln ? ", " + ln : "";
}

/* the lessons ("B1L01"...) that have reviews due in this book */

function dueGroups(d: Deck, p: Prog, mk: string) {
  const mkd = LS.get("mode@" + d.id, mk);
  const m = /^[hpe]{1,3}$/.test(mkd) ? mkd : "h";
  const now = Date.now();
  const gs = new Set<string>();
  d.cards.forEach((k, i) => {
    if (!k.g || !usable(k, m, false)) {
      return;
    }
    const c = getRec(p, m, i);
    if (c && c.d <= now) {
      gs.add(k.g);
    }
  });
  return [...gs].sort();
}

/* a short name for a set of lessons: "Lesson 1", "Lessons 1–3", "Lessons 1, 4" or "6 lessons" */

function lessonSpan(gs: (string | undefined)[], d: Deck) {
  const u = [...new Set(gs.filter((g): g is string => /^B\d+L\d+/i.test(g || "")))].sort();
  if (!u.length) {
    return "";
  }
  if (u.length === 1) {
    return lessonName(u[0], d);
  }
  const books = new Set(u.map(g => /^B(\d+)/i.exec(g)![1]));
  if (books.size > 1) {
    return u.length + " lessons";
  }
  const first = lessonName(u[0], d);
  const nums = u.map(g => +/L(\d+)/i.exec(g)![1]);
  const run = nums.every((x, i) => !i || x === nums[i - 1] + 1);
  const pre = first.replace(/Lesson \d+$/, "");
  if (run) {
    return pre + "Lessons " + nums[0] + "–" + nums[nums.length - 1];
  }
  return nums.length <= 3 ? pre + "Lessons " + nums.join(", ") : nums.length + " lessons";
}
