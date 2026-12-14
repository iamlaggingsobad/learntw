/* LearnTW · Stamps and the stamp book */

/* ================= stamps 集章 ================= */
const INK = { red: "var(--ink-red)", indigo: "var(--ink-black)", jade: "var(--ink-black)", plum: "var(--ink-red)", ochre: "var(--ink-gold)", black: "var(--ink-black)", gold: "var(--ink-gold)" };
const ZN = "〇一二三四五六七八九";
const zhNum = (n: number) => n <= 0 ? "〇" : n < 10 ? ZN[n] : n === 10 ? "十" : n < 20 ? "十" + ZN[n - 10] : n < 100 ? ZN[Math.floor(n / 10)] + "十" + (n % 10 ? ZN[n % 10] : "") : String(n);
const escH = (t: unknown) => String(t).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch as "&" | "<" | ">" | '"']));
const hashRot = (id: string) => {
  let h = 0;
  for (const ch of id) {
    h = (h * 31 + ch.charCodeAt(0)) | 0;
  }
  return Math.abs(h) % 15 - 7;
};
let stSeq = 0;

/* one stamp as SVG. s={shape:circle|square|oval|octa, ink, big, label, date, rot, empty, fill} */
interface StampLook {
  shape?: string;
  /** a name in INK, or a colour */
  ink?: string;
  big?: string;
  label?: string;
  date?: string;
  rot?: number;
  /** not earned yet: a pencil outline */
  empty?: boolean;
  fill?: boolean;
}

/** a stamp in the stamp book. grp: its page; prog: l of n done so far; num: the lesson's number */
interface Stamp extends StampLook {
  id: string;
  label: string;
  ok: boolean;
  grp?: string;
  hint?: string;
  prog?: { l: number; n: number };
  num?: number;
}

/** what the home screen has already read, so the stamp book doesn't read it again */
interface StampPre {
  m: Record<string, LogDay>;
  ds: Deck[];
  P?: Map<string, Prog>;
}

function stampSVG(s: StampLook) {
  const id = "st" + (++stSeq);
  const col = s.empty ? "var(--pencil)" : (INK[s.ink as keyof typeof INK] || s.ink);
  const big = s.big || "";
  const n = [...big].length;
  const fs = n <= 1 ? 40 : n === 2 ? 29 : n === 3 ? 22 : 18;
  const paper = "var(--card)";
  const tc = s.fill ? paper : col;
  const dash = s.empty ? ' stroke-dasharray="3 3.5"' : "";
  const T = (t: string, y: number, sz: number, w?: number) => `<text x="50" y="${y}" font-size="${sz}" font-weight="${w || 700}" text-anchor="middle" dominant-baseline="central" fill="${tc}">${escH(t)}</text>`;
  let sh = "";
  let tx = "";
  if (s.shape === "circle") {
    sh = `<circle cx="50" cy="50" r="45" fill="${s.fill ? col : "none"}" stroke-width="3.6"${dash}/>` + (s.empty ? "" : `<circle cx="50" cy="50" r="38.5" fill="none" stroke-width="1.3" stroke="${s.fill ? paper : col}"/>`);
    tx = `<defs><path id="${id}a" d="M 19 50 A 31 31 0 0 1 81 50"/><path id="${id}b" d="M 13 50 A 37 37 0 0 0 87 50"/></defs>` + T(big, 50, n <= 2 ? fs * .9 : fs * .78)
      + (s.label ? `<text font-size="8.6" font-weight="600" fill="${tc}"><textPath href="#${id}a" startOffset="50%" text-anchor="middle">${escH(s.label)}</textPath></text>` : "")
      + (s.date ? `<text font-size="7.6" fill="${tc}"><textPath href="#${id}b" startOffset="50%" text-anchor="middle">${escH(s.date)}</textPath></text>` : "");
  } else if (s.shape === "oval") {
    sh = `<ellipse cx="50" cy="50" rx="46" ry="35" fill="${s.fill ? col : "none"}" stroke-width="3.4"${dash}/>` + (s.empty ? "" : `<ellipse cx="50" cy="50" rx="40" ry="29" fill="none" stroke-width="1.2" stroke="${s.fill ? paper : col}"/>`);
    tx = T(big, 45, Math.min(fs, 26)) + (s.label ? T(s.label, 66, 8.4, 600) : "") + (s.date ? T(s.date, 75, 6.6, 500) : "");
  } else if (s.shape === "octa") {
    const P = (r: number) => [...Array(8)].map((_, k) => {
      const a = Math.PI / 8 + k * Math.PI / 4;
      return (50 + r * Math.cos(a)).toFixed(1) + "," + (50 + r * Math.sin(a)).toFixed(1);
    }).join(" ");
    sh = `<polygon points="${P(47)}" fill="${s.fill ? col : "none"}" stroke-width="3.4"${dash}/>` + (s.empty ? "" : `<polygon points="${P(40)}" fill="none" stroke-width="1.2" stroke="${s.fill ? paper : col}"/>`);
    tx = T(big, 45, fs) + (s.label ? T(s.label, 68, 8, 600) : "") + (s.date ? T(s.date, 77, 6.6, 500) : "");
  } else {
    sh = `<rect x="6" y="6" width="88" height="88" rx="8" fill="${s.fill ? col : "none"}" stroke-width="3.6"${dash}/>` + (s.empty ? "" : `<rect x="13" y="13" width="74" height="74" rx="3" fill="none" stroke-width="1.3" stroke="${s.fill ? paper : col}"/>`);
    tx = T(big, s.label ? 44 : 50, s.label ? fs : fs * 1.25) + (s.label ? T(s.label, 71, 8.4, 600) : "") + (s.date ? T(s.date, 80, 6.6, 500) : "");
  }
  if (s.empty) {
    sh = sh.replace(/stroke-width="[\d.]+"/g, 'stroke-width="1.6"');
  }
  return `<svg class="st" viewBox="0 0 100 100" aria-hidden="true"><g transform="rotate(${s.rot || 0} 50 50)"><g stroke="${col}" ${s.empty ? 'opacity=".9"' : 'filter="url(#ink)"'}>${sh}</g>${s.empty ? "" : `<g filter="url(#inkt)">${tx}</g>`}</g>${s.empty ? `<text x="50" y="50" font-size="${Math.min(fs, 26)}" font-weight="700" text-anchor="middle" dominant-baseline="central" fill="var(--pencil)" opacity=".55">${escH(big)}</text>` : ""}</svg>`;
}
/** stamp id → the day it was earned */
const stampsGot = (): Record<string, string> => {
  try {
    return JSON.parse(LS.get("stamps", "{}")) || {};
  }
  catch (e) {
    return {};
  }
};
const fmtD = (k: string | undefined) => k ? k.replace(/-/g, "·") : "";

function bestStreak(m: Record<string, LogDay>) {
  const ks = Object.keys(m).filter(k => (m[k].n || 0) > 0).sort();
  let best = 0;
  let run = 0;
  let prev: number | null = null;
  for (const k of ks) {
    const d = new Date(k + "T12:00:00").getTime();
    run = prev != null && Math.round((d - prev) / DAY) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

function learnedSet(p: Pick<Prog, "c" | "m">) {
  const S = new Set<number>();
  const add = (R: RecMap | undefined) => {
    for (const i in R || {}) {
      if ((R![i].b || 0) >= 2) {
        S.add(+i);
      }
    }
  };
  add(p.c);
  for (const k in p.m || {}) {
    if (!k.startsWith("s:")) {
      add(p.m![k]);
    }
  }
  return S;
}

function lessonStamps(d: Deck, p: Pick<Prog, "c" | "m">) {
  const L = learnedSet(p);
  const gs: Record<string, { n: number; l: number }> = {};
  d.cards.forEach((k, i) => {
    if (!k.g) {
      return;
    }
    ((gs[k.g] || (gs[k.g] = { n: 0, l: 0 })) as unknown as unknown[])[0];
    gs[k.g].n++;
    if (L.has(i)) {
      gs[k.g].l++;
    }
  });
  const books = new Set(Object.keys(gs).map(g => (/^B(\d+)/.exec(g) || [0, ""])[1]));
  return Object.keys(gs).sort().map(g => {
    const ln = +(/L(\d+)/.exec(g) || [0, 0])[1];
    const bk = (/^B(\d+)/.exec(g) || [0, ""])[1];
    const x = gs[g];
    return { id: "L:" + d.name + ":" + g, shape: "oval", ink: "indigo", big: zhNum(ln) + "課", label: (books.size > 1 ? "Book " + bk + " · " : "") + "Lesson " + ln, ok: x.n > 0 && x.l >= x.n, prog: x, num: ln };
  });
}

async function stampCatalog(pre?: StampPre) {
  const m = pre && pre.m || await logs();
  const ds = pre && pre.ds || await dbAll("decks");
  const got = stampsGot();
  const out: Stamp[] = [];
  const total = Object.values(m).reduce((a, x) => a + (x.n || 0), 0);
  const bs = Math.max(bestStreak(m), streak(m));
  const add = (grp: string, o: Stamp) => {
    o.grp = grp;
    o.rot = hashRot(o.id);
    out.push(o);
  };
  add("Milestones", { id: "first", shape: "square", ink: "red", big: "初", label: "First session", ok: total > 0 });
  ([[3, "三日"], [7, "七日"], [14, "十四日"], [30, "三十日"], [100, "百日"], [365, "一年"]] as [number, string][]).forEach(([n, b], i) => add("Milestones", { id: "streak:" + n, shape: "circle", ink: i % 2 ? "indigo" : "red", big: b, label: n + "-day streak", ok: bs >= n, prog: { l: Math.min(bs, n), n } }));
  ([[100, "百"], [500, "五百"], [1000, "千"], [5000, "五千"], [10000, "萬"]] as [number, string][]).forEach(([n, b]) => add("Milestones", { id: "ans:" + n, shape: "octa", ink: "ochre", big: b, label: n.toLocaleString("en") + " answers", ok: total >= n, prog: { l: Math.min(total, n), n } }));
  add("Milestones", { id: "perfect", shape: "square", ink: "plum", big: "全對", label: "Perfect session", ok: !!got.perfect, hint: "10+ cards, all right first try" });
  add("Milestones", { id: "tone", shape: "circle", ink: "ochre", big: "聲", label: "Perfect tone drill", ok: !!got.tone, hint: "15 of 15 in the tone drill" });
  for (const d of ds.slice().sort((a, b) => a.name.localeCompare(b.name))) {
    const p = (pre && pre.P && pre.P.get(d.id)) || (await dbGet("prog", d.id)) || { c: {} };
    lessonStamps(d, p).forEach(o => add(d.name, o));
    const all = d.cards.length;
    const l = learnedSet(p).size;
    add(d.name, { id: "D:" + d.name, shape: "square", ink: "plum", big: "全冊", label: "Whole deck", ok: all > 0 && l >= all, prog: { n: all, l } });
  }
  out.forEach(o => {
    o.date = got[o.id] || "";
  });
  return out;
}

/* record newly earned stamps; returns the new ones */

async function checkStamps(pre?: StampPre) {
  const cat = await stampCatalog(pre);
  const got = stampsGot();
  const nw: Stamp[] = [];
  for (const o of cat) {
    if (o.ok && !got[o.id]) {
      got[o.id] = today();
      o.date = got[o.id];
      nw.push(o);
    }
  }
  if (nw.length) {
    LS.set("stamps", JSON.stringify(got));
    LS.set("lastEdit", String(Date.now()));
  }
  return nw;
}

function award(id: string) {
  const g = stampsGot();
  if (g[id]) {
    return false;
  }
  g[id] = today();
  LS.set("stamps", JSON.stringify(g));
  LS.set("lastEdit", String(Date.now()));
  return true;
}
const buzz = (p: number | number[]) => {
  try {
    navigator.vibrate && navigator.vibrate(p);
  }
  catch (e) {
  }
};

function stampCell(o: Stamp, big?: boolean) {
  const d = document.createElement("div");
  d.className = "scell" + (o.ok ? "" : " no");
  d.innerHTML = stampSVG({ ...o, label: "", empty: !o.ok, date: o.ok && o.shape === "circle" ? fmtD(o.date) : "" }) + `<b></b><small></small>`;
  d.querySelector("b")!.textContent = o.label;
  d.querySelector("small")!.textContent = o.ok ? (o.date ? fmtD(o.date) : "") : o.hint || (o.prog ? (o.prog.l + " / " + o.prog.n + (o.id.startsWith("streak") ? " days" : o.id.startsWith("ans") ? "" : " learned")) : "Not yet");
  return d;
}

function slotCell(o: Stamp, i: number) {
  const d = document.createElement("div");
  d.className = "slot stg" + (o.ok ? "" : " no");
  d.style.setProperty("--i", i || 0);
  let h = 0;
  for (const ch of o.id) {
    h = (h * 33 + ch.charCodeAt(0)) | 0;
  }
  h = Math.abs(h);
  const dx = o.ok ? h % 11 - 5 : 0;
  const dy = o.ok ? (h >> 4) % 11 - 5 : 0;
  d.innerHTML = `<div class="slot-in"><div style="transform:translate(${dx}px,${dy}px)">${stampSVG({ ...o, label: "", empty: !o.ok, date: o.ok && o.shape === "circle" ? fmtD(o.date) : "" })}</div></div><b></b><small></small>`;
  d.querySelector("b")!.textContent = o.label;
  d.querySelector("small")!.textContent = o.ok ? (o.date ? fmtD(o.date) : "") : o.hint || (o.prog ? (o.prog.l + " / " + o.prog.n + (o.id.startsWith("streak") ? " days" : o.id.startsWith("ans") ? "" : " learned")) : "Not yet");
  return d;
}
let bookFrom = "home";

/* target: the page to open at (a book's name) */
async function openBook(target?: string | null) {
  bookFrom = $("dk").classList.contains("hid") ? "home" : "dk";
  show_("book");
  /* a tab of its own: the back arrow only when it was opened from a book's page */
  $("bb").classList.toggle("hid", bookFrom !== "dk");
  const cat = await stampCatalog();
  const n = cat.filter(o => o.ok).length;
  const box = $("bkb");
  const tabs = $("bktabs");
  $("bkn").textContent = n + " of " + cat.length + " stamps collected. Learn a lesson, keep a streak or reach a milestone to earn the next one.";
  box.textContent = "";
  tabs.textContent = "";
  const groups = [...new Set(cat.map(o => o.grp))];
  const pages: HTMLElement[] = [];
  groups.forEach((g, gi) => {
    const items = cat.filter(o => o.grp === g);
    const pg = document.createElement("article");
    pg.className = "page";
    pg.innerHTML = `<header><h2></h2><span class="cnt">${items.filter(o => o.ok).length} of ${items.length}</span></header><div class="sgrid"></div><footer>— ${gi + 1} —</footer>`;
    pg.querySelector("h2")!.textContent = prettyDeck(g!);
    const gr = pg.querySelector(".sgrid")!;
    items.forEach((o, i) => {
      const c = slotCell(o, i);
      if (o.ok) {
        const st = c.querySelector("svg")!;
        st.classList.add("press");
        st.style.animationDelay = (.15 + i * .04) + "s";
      }
      gr.appendChild(c);
    });
    box.appendChild(pg);
    pages.push(pg);
    const t = document.createElement("button");
    t.type = "button";
    t.setAttribute("role", "tab");
    t.textContent = prettyDeck(g!);
    t.onclick = () => box.scrollTo({ left: pg.offsetLeft - box.offsetLeft, behavior: "smooth" });
    tabs.appendChild(t);
  });
  const mark = () => {
    const x = box.scrollLeft + 4;
    let k = 0;
    pages.forEach((pg, i) => {
      if (pg.offsetLeft - box.offsetLeft <= x) {
        k = i;
      }
    });
    [...tabs.children].forEach((t, i) => {
      t.classList.toggle("on", i === k);
      t.setAttribute("aria-selected", i === k);
    });
  };
  box.onscroll = () => {
    clearTimeout(box._t);
    box._t = setTimeout(mark, 60);
  };
  const gi = Math.max(0, groups.indexOf(typeof target === "string" ? target : ""));
  box.scrollLeft = pages[gi] ? pages[gi].offsetLeft - box.offsetLeft : 0;
  mark();
}
$("calt").onclick = () => {
  const el = $("hm");
  const n = new Date();
  if (cal.exp) {
    if (cal.v !== "m" || cal.y !== n.getFullYear() || cal.m !== n.getMonth() || cal.sel) {
      cal.v = "m";
      cal.y = n.getFullYear();
      cal.m = n.getMonth();
      cal.sel = null;
      paintCal(cal.L || {}, cal.g || 20);
      void el.offsetHeight;
    }
    cal.exp = false;
  } else {
    cal.exp = true;
  }
  calLabel();
};
$("bb").onclick = () => {
  if (bookFrom === "dk" && deck) {
    openDeck(deck.id);
  } else {
    home();
  }
};
$("bkopen").onclick = () => openBook();
$("lst").onclick = () => openBook(deck && deck.name);

async function paintBookRow(pre?: StampPre) {
  const got = stampsGot();
  const ids = Object.keys(got).sort((a, b) => got[b] < got[a] ? -1 : 1);
  const b = $("bkopen");
  if (!(pre ? pre.ds : await dbAll("decks")).length) {
    b.classList.add("hid");
    return;
  }
  const cat = await stampCatalog(pre);
  const by = Object.fromEntries(cat.map(o => [o.id, o]));
  const recent = ids.map(i => by[i]).filter(Boolean).slice(0, 3);
  b.classList.remove("hid");
  const nOk = cat.filter(o => o.ok).length;
  b.innerHTML = `<span class="mini">${recent.length ? recent.map(o => stampSVG({ ...o, label: "", date: "" })).join("") : stampSVG({ shape: "square", big: "集", empty: true })}</span><span><b>${nOk} of ${cat.length} stamps collected</b><small></small></span>${ic("chev")}`;
  b.querySelector("small")!.textContent = recent.length ? "Latest: " + recent[0].label : nOk ? "Tap to open your stamp book" : "Finish a session to earn your first stamp";
}

function paintLessonStrip() {
  const el = $("lst");
  if (!deck) {
    el.innerHTML = "";
    return;
  }
  const ls = lessonStamps(deck, prog!);
  const got = stampsGot();
  if (!ls.length) {
    el.innerHTML = "";
    el.classList.add("hid");
    return;
  }
  el.classList.remove("hid");
  const n = ls.filter(o => o.ok && got[o.id]).length;
  el.innerHTML = `<div class="lst-h"><b>Lesson stamps</b><span>${n} of ${ls.length}</span></div><div class="lst-g">` + ls.map(o => o.ok && got[o.id] ? stampSVG({ shape: "circle", ink: "black", rot: hashRot(o.id), big: zhNum(o.num) }).replace('<svg ', '<svg role="img" aria-label="' + escH(o.label) + ' stamped" ') : `<span class="lslot" title="${escH(o.label)}: ${o.prog.l} of ${o.prog.n} learned">${o.num}</span>`).join("") + "</div>";
  el.querySelectorAll<HTMLElement | SVGSVGElement>(".lst-g>*").forEach((c, i) => {
    if (c.tagName === "svg") {
      c.classList.add("press");
      c.style.animationDelay = (i * .035) + "s";
    } else {
      c.classList.add("stg");
      c.style.setProperty("--i", i);
    }
  });
}
