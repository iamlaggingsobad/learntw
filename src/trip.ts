/* LearnTW · The Trip tab's map: the Taipei Metro, with your books riding its lines (plan/design/METRO-THEME.md,
   canvas MT3 and MT4; ported from plan/design/gen/metro/metro_svg.py).

   - Lines run on 45° and 90° only, with rounded bends; a station sitting on a bend keeps a sharp joint so its marker
     sits on the line. Each line ends in a square with its Hanzi, like the station maps.
   - Close in, stations are number tags (R over 15) with their names in Chinese and English; further out they are
     round markers with the Chinese only; right out, only your lesson stations and changes are named. Names are placed
     round their station so they don't sit on a line, a marker or another name.
   - A line with no book is grey. A lesson station is outlined in its line's colour, a stamped one is filled.
   - Drag or swipe to move, pinch, scroll or the +/- buttons to zoom. Tap a line: its panel (Depart and the list of its
     stations). Tap a station: its card (Depart from here). The map is a picture with one label for screen readers;
     the panel and the list of lines under the map are what a screen reader uses. */

/** a line of yours on the map: the book riding it and its lessons, in order (g: "B1L03") */
interface MapLine {
  li: number;
  id: string;
  name: string;
  les: { g: string; words: number; ok: boolean }[];
  /** the next lesson to stamp (the last one when all are stamped) */
  at: number;
}

/* map units → SVG units, as metro_svg.py's P(): a margin round the map, and room for the end squares */
const MM_K = 1.35;
const MM_X0 = Math.min(...Object.values(METRO_STATIONS).map(s => s.x));
const MM_Y0 = Math.min(...Object.values(METRO_STATIONS).map(s => s.y));
const MM_W = (Math.max(...Object.values(METRO_STATIONS).map(s => s.x)) - MM_X0) * MM_K + 400;
const MM_H = (Math.max(...Object.values(METRO_STATIONS).map(s => s.y)) - MM_Y0) * MM_K + 150;
const mmP = (x: number, y: number): [number, number] => [(x - MM_X0) * MM_K + 190, (y - MM_Y0) * MM_K + 70];
const mmXY = (p: MetroPoint): [number, number] => typeof p === "string" ? mmP(METRO_STATIONS[p].x, METRO_STATIONS[p].y) : mmP(p[0], p[1]);

/* a code's line: "BR10" → 5. R must not take "BR", so the line code is followed by a digit */
const codeLine = (c: string) => METRO_LINES.findIndex(l => new RegExp("^" + l.code + "\\d").test(c));
const linesAt = (sid: string) => METRO_STATIONS[sid].codes.map(codeLine);

/** the SVG path of a route: rounded corners at plain bends only */
function mmPath(route: MetroPoint[]) {
  const pts = route.map(mmXY);
  const f = (n: number) => n.toFixed(1);
  let d = "M" + f(pts[0][0]) + "," + f(pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[i + 1];
    const v1 = [x1 - x0, y1 - y0];
    const v2 = [x2 - x1, y2 - y1];
    const l1 = Math.hypot(v1[0], v1[1]);
    const l2 = Math.hypot(v2[0], v2[1]);
    const cross = Math.abs(v1[0] * v2[1] - v1[1] * v2[0]) / (l1 * l2 || 1);
    if (cross < 1e-3 || typeof route[i] === "string") {
      d += " L" + f(x1) + "," + f(y1);
      continue;
    }
    const r = Math.min(12, l1 / 2, l2 / 2);
    d += " L" + f(x1 - v1[0] / l1 * r) + "," + f(y1 - v1[1] / l1 * r) + " Q" + f(x1) + "," + f(y1) + " " + f(x1 + v2[0] / l2 * r) + "," + f(y1 + v2[1] / l2 * r);
  }
  return d + " L" + f(pts[pts.length - 1][0]) + "," + f(pts[pts.length - 1][1]);
}

/* every straight piece of every line, for keeping names off the lines */
const MM_SEGS: [number, number, number, number][] = Object.values(METRO_ROUTES).flatMap(ps => ps.flatMap(p => {
  const pts = p.map(mmXY);
  return pts.slice(1).map((q, i) => [pts[i][0], pts[i][1], q[0], q[1]] as [number, number, number, number]);
}));

/** does the segment cross the box? (Liang-Barsky) */
function segHits(s: [number, number, number, number], bx: number, by: number, w: number, h: number) {
  const dx = s[2] - s[0];
  const dy = s[3] - s[1];
  let t0 = 0;
  let t1 = 1;
  for (const [p, q] of [[-dx, s[0] - bx], [dx, bx + w - s[0]], [-dy, s[1] - by], [dy, by + h - s[1]]]) {
    if (p === 0) {
      if (q < 0) {
        return false;
      }
      continue;
    }
    const t = q / p;
    if (p < 0) {
      if (t > t1) {
        return false;
      }
      t0 = Math.max(t0, t);
    } else {
      if (t < t0) {
        return false;
      }
      t1 = Math.min(t1, t);
    }
  }
  return true;
}

/* rough text widths (no layout pass): a Hanzi is about 1.06 em, Latin about half */
const mmTextW = (s: string, fs: number) => [...s].reduce((a, c) => a + (c.charCodeAt(0) > 0x2e80 ? fs * 1.06 : /[il.'/ ]/.test(c) ? fs * .3 : fs * .55), 0);

/* the tag's size in SVG units at fz 1 (17 × 20, wider for three-digit numbers), and a code's two parts (R, 15) */
const MM_TW = 17;
const MM_TH = 20;
const tagParts = (c: string) => {
  const l = METRO_LINES[codeLine(c)];
  return l ? [l.code, c.slice(l.code.length)] : ["", c];
};
const tagW = (c: string) => MM_TW + Math.max(0, tagParts(c)[1].length - 2) * 4.5;

/* close in: tags; further out: round markers; right out: only key names. Each has its own text size, so names stay
   readable on screen across its range of zoom */
type MMMode = "tag" | "mini" | "far";
const MM_FZ: Record<MMMode, number> = { tag: 1.15, mini: 1.6, far: 2.4 };
const MM_SIDES = ["e", "w", "n", "s", "ne", "nw", "se", "sw", "ne2", "nw2", "se2", "sw2"];

/** a name's box beside its station: [x, y, w, h, anchor]; "2" sides sit further out */
function labelBox(sid: string, side: string, en: boolean, fz: number, ext: [number, number]): [number, number, number, number, string] {
  const v = METRO_STATIONS[sid];
  const [x, y] = mmP(v.x, v.y);
  const fzh = 13 * fz;
  const fen = 8.5 * fz;
  const w = Math.max(mmTextW(v.zh, fzh), en ? mmTextW(v.en, fen) : 0);
  const h = fzh + (en ? fen + 2 : 0);
  const far = side.endsWith("2");
  const sd = far ? side.slice(0, -1) : side;
  const g = far ? 16 : 5;
  const gx = ext[0] + g;
  const gy = ext[1] + g;
  if (sd === "e") {
    return [x + gx, y - fzh * .62, w, h, "start"];
  }
  if (sd === "w") {
    return [x - gx - w, y - fzh * .62, w, h, "end"];
  }
  if (sd === "n") {
    return [x - w / 2, y - gy - h, w, h, "middle"];
  }
  if (sd === "s") {
    return [x - w / 2, y + gy, w, h, "middle"];
  }
  if (sd === "ne") {
    return [x + gx * .8, y - gy * .8 - h, w, h, "start"];
  }
  if (sd === "nw") {
    return [x - gx * .8 - w, y - gy * .8 - h, w, h, "end"];
  }
  if (sd === "se") {
    return [x + gx * .8, y + gy * .7, w, h, "start"];
  }
  return [x - gx * .8 - w, y + gy * .7, w, h, "end"];
}

const mmPlaced = new Map<string, Record<string, string>>();
/** where each name goes: each station tries every side and keeps the one that overlaps least (names, markers, lines,
    the end squares), a few rounds until nothing moves. Kept per view, so it runs once. */
function placeLabels(which: string[], en: boolean, fz: number, ext: Record<string, [number, number]>, avoid: [number, number, number, number][], key: string) {
  const hit = mmPlaced.get(key);
  if (hit) {
    return hit;
  }
  const side: Record<string, string> = {};
  const boxes: Record<string, [number, number, number, number]> = {};
  const box = (s: string, sd: string): [number, number, number, number] => {
    const [bx, by, w, h] = labelBox(s, sd, en, fz, ext[s]);
    return [bx - 2, by - 2, w + 4, h + 4];
  };
  const over = (a: number[], b: number[]) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
  const dots = Object.keys(METRO_STATIONS).map(s => [s, ...mmP(METRO_STATIONS[s].x, METRO_STATIONS[s].y)] as [string, number, number]);
  // names can only meet names and markers of stations nearby
  const reach = 260 * fz;
  const around: Record<string, [string, number, number][]> = {};
  for (const s of which) {
    const [x, y] = mmP(METRO_STATIONS[s].x, METRO_STATIONS[s].y);
    around[s] = dots.filter(d => d[0] !== s && Math.abs(d[1] - x) < reach && Math.abs(d[2] - y) < reach);
  }
  const named = new Set(which);
  const near: Record<string, string[]> = {};
  for (const s of which) {
    near[s] = around[s].map(d => d[0]).filter(o => named.has(o));
  }
  // what doesn't move between rounds (markers, lines, end squares, the side's own price) is costed once per side
  const fixed = new Map<string, number>();
  const still = (s: string, sd: string) => {
    const k = s + " " + sd;
    let c = fixed.get(k);
    if (c !== undefined) {
      return c;
    }
    const b = box(s, sd);
    c = 0;
    for (const [o, sx, sy] of around[s]) {
      const [mw, mh] = ext[o];
      if (b[0] - mw - 2 < sx && sx < b[0] + b[2] + mw + 2 && b[1] - mh - 2 < sy && sy < b[1] + b[3] + mh + 2) {
        c += 8;
      }
    }
    for (const g of MM_SEGS) {
      // most pieces are far away: a cheap box test first
      if (Math.max(g[0], g[2]) < b[0] - 3 || Math.min(g[0], g[2]) > b[0] + b[2] + 3 || Math.max(g[1], g[3]) < b[1] - 3 || Math.min(g[1], g[3]) > b[1] + b[3] + 3) {
        continue;
      }
      if (segHits(g, b[0] - 3, b[1] - 3, b[2] + 6, b[3] + 6)) {
        c += 12;
      }
    }
    for (const a of avoid) {
      if (over(b, a)) {
        c += 20;
      }
    }
    c += (sd !== METRO_STATIONS[s].side ? .4 : 0) + (sd.endsWith("2") ? 2.5 : 0);
    fixed.set(k, c);
    return c;
  };
  const cost = (s: string, sd: string) => {
    const b = box(s, sd);
    let c = still(s, sd);
    for (const o of near[s]) {
      if (over(b, boxes[o])) {
        c += 20;
      }
    }
    return c;
  };
  for (const s of which) {
    side[s] = METRO_STATIONS[s].side;
    boxes[s] = box(s, side[s]);
  }
  for (let round = 0; round < 8; round++) {
    let moved = 0;
    for (const s of which) {
      let best = side[s];
      let bc = cost(s, best);
      for (const sd of MM_SIDES) {
        const c = cost(s, sd);
        if (c < bc) {
          best = sd;
          bc = c;
        }
      }
      if (best !== side[s]) {
        side[s] = best;
        boxes[s] = box(s, best);
        moved++;
      }
    }
    if (!moved) {
      break;
    }
  }
  mmPlaced.set(key, side);
  return side;
}

const mmEsc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const lnFill = (li: number) => "var(--l" + (li + 1) + ")";
const lnText = (li: number) => "var(--l" + (li + 1) + "-tx)";
const lnOn = (li: number) => METRO_LINES[li].inkOn ? "var(--on-lt)" : "var(--on-dk)";
const f1 = (n: number) => n.toFixed(1);

/** the map's state: your lines, the line you ride, what is picked, and the view (SVG units) */
const tm = {
  lines: new Map<number, MapLine>(),
  cur: -1,
  selLine: -1,
  selSt: "",
  view: { x: 0, y: 0, w: 0, h: 0 },
  drawn: "",
};

/** a station's state on line li: off (no book), done, todo (a lesson to come) or other (not a lesson of yours) */
function stState(sid: string, li: number) {
  const ml = tm.lines.get(li);
  if (!ml) {
    return "off";
  }
  const i = METRO_BOOKS[li] ? METRO_BOOKS[li].stations.indexOf(sid) : -1;
  if (i < 0 || i >= ml.les.length) {
    return "other";
  }
  return ml.les[i].ok ? "done" : "todo";
}

/* the station you're at: the next lesson of the line you rode last */
function hereSt() {
  const ml = tm.lines.get(tm.cur);
  return ml && ml.les.length && METRO_BOOKS[tm.cur] ? METRO_BOOKS[tm.cur].stations[ml.at] || "" : "";
}

/** the map's SVG for a mode and the current selection (the view is only the viewBox, set apart) */
function mapSvg(mode: MMMode) {
  const fz = MM_FZ[mode];
  const sel = tm.selLine;
  const dim = sel >= 0;
  const here = hereSt();
  const lessonSt = new Set<string>();
  tm.lines.forEach((ml, li) => (METRO_BOOKS[li] ? METRO_BOOKS[li].stations : []).slice(0, ml.les.length).forEach(s => lessonSt.add(s)));
  const onSel = (sid: string) => sel >= 0 && linesAt(sid).includes(sel);
  const tagged = (sid: string) => mode === "tag" && (!dim || onSel(sid));
  const ext: Record<string, [number, number]> = {};
  for (const sid of Object.keys(METRO_STATIONS)) {
    const codes = METRO_STATIONS[sid].codes;
    const r = (codes.length > 1 ? 6.2 : 4.4) * fz + 1;
    ext[sid] = tagged(sid) ? [codes.reduce((a, c) => a + tagW(c), 0) * fz / 2 + 1, MM_TH * fz / 2 + 1] : [r, r];
  }
  if (here) {
    // room for the ring round the station you're at
    ext[here] = [ext[here][0] + 7, ext[here][1] + 7];
  }
  const o: string[] = [];
  const ends: [number, number, number, number, number][] = [];
  METRO_LINES.forEach((l, li) => {
    const on = tm.lines.has(li);
    const col = on ? lnFill(li) : "var(--rule)";
    const op = dim && li !== sel ? .22 : 1;
    METRO_ROUTES[l.code].forEach(p => {
      const d = mmPath(p);
      o.push(`<path d="${d}" class="mm-hit" data-line="${li}"/>`);
      if (l.code === "Y" && on) {
        // yellow gets a thin ink casing so it reads on paper
        o.push(`<path d="${d}" class="mm-case" opacity="${op}"/>`);
      }
      if (li === sel) {
        o.push(`<path d="${d}" class="mm-glow" style="stroke:${col}"/>`);
      }
      o.push(`<path d="${d}" class="mm-ln" style="stroke:${col}" opacity="${op}"/>`);
    });
    const p = METRO_ROUTES[l.code][0];
    for (const [e, q] of [[p[0], p[1]], [p[p.length - 1], p[p.length - 2]]]) {
      const [ex, ey] = mmXY(e);
      const [qx, qy] = mmXY(q);
      const len = Math.hypot(ex - qx, ey - qy) || 1;
      ends.push([li, ex, ey, ex + (ex - qx) / len * 30 * fz, ey + (ey - qy) / len * 30 * fz]);
    }
  });
  const hs = 11 * fz;
  for (const [li, ex, ey, bx, by] of ends) {
    const on = tm.lines.has(li);
    const col = on ? lnFill(li) : "var(--rule)";
    o.push(`<g class="mm-end" data-line="${li}" opacity="${dim && li !== sel ? .22 : 1}"><path d="M${f1(ex)},${f1(ey)} L${f1(bx)},${f1(by)}" style="stroke:${col}"/>`
      + `<rect x="${f1(bx - hs)}" y="${f1(by - hs)}" width="${f1(2 * hs)}" height="${f1(2 * hs)}" rx="${f1(4 * fz)}" style="fill:${col};stroke-width:${f1(1.6 * fz)}"/>`
      + `<text x="${f1(bx)}" y="${f1(by + 5 * fz)}" font-size="${f1(14 * fz)}" style="fill:${on ? lnOn(li) : "var(--paper)"}">${METRO_LINES[li].short}</text></g>`);
  }
  // which stations are named: with a line picked, its stations; otherwise all, or right out your lessons and changes
  const which = Object.keys(METRO_STATIONS).filter(sid => dim ? onSel(sid) : mode !== "far" || lessonSt.has(sid) || linesAt(sid).length > 1);
  const en = mode === "tag";
  const avoid = ends.map(e => [e[3] - 13 * fz, e[4] - 13 * fz, 26 * fz, 26 * fz] as [number, number, number, number]);
  const sides = placeLabels(which, en, fz, ext, avoid, mode + "|" + sel + "|" + here + "|" + [...tm.lines.values()].map(l => l.li + ":" + l.les.length).join());
  const named = new Set(which);
  for (const sid of Object.keys(METRO_STATIONS)) {
    const v = METRO_STATIONS[sid];
    const [x, y] = mmP(v.x, v.y);
    const ls = linesAt(sid);
    o.push(`<g class="mm-st" data-st="${sid}" opacity="${!dim || onSel(sid) ? 1 : .3}"><circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(16 * Math.max(1, fz * .8))}" class="mm-tap"/>`);
    if (tagged(sid)) {
      const th = MM_TH * fz;
      const tot = v.codes.reduce((a, c) => a + tagW(c), 0) * fz;
      let cx = x - tot / 2;
      const y0 = y - th / 2;
      for (const c of v.codes) {
        const li = codeLine(c);
        const st = stState(sid, li);
        const tw = tagW(c) * fz;
        const [head, num] = tagParts(c);
        const fill = st === "done" ? lnFill(li) : "var(--card)";
        const bd = st === "off" ? "var(--rule)" : lnFill(li);
        const tc = st === "done" ? lnOn(li) : st === "off" ? "var(--mut)" : st === "todo" ? lnText(li) : "var(--ink)";
        const bw = st === "done" ? 0 : st === "todo" ? 2.2 * fz : 1.4 * fz;
        o.push(`<rect x="${f1(cx + .6)}" y="${f1(y0 + .6)}" width="${f1(tw - 1.2)}" height="${f1(th - 1.2)}" rx="${f1(3.5 * fz)}" style="fill:${fill};stroke:${bd};stroke-width:${f1(bw)}"/>`
          + `<text class="mm-tg" x="${f1(cx + tw / 2)}" y="${f1(y0 + th * .42)}" font-size="${f1(6.6 * fz)}" style="fill:${tc}">${head}</text>`
          + `<text class="mm-tn" x="${f1(cx + tw / 2)}" y="${f1(y0 + th * .86)}" font-size="${f1(8.6 * fz)}" style="fill:${tc}">${num}</text>`);
        cx += tw;
      }
      if (v.codes.length > 1) {
        o.push(`<rect x="${f1(x - tot / 2 - 1)}" y="${f1(y0 - 1)}" width="${f1(tot + 2)}" height="${f1(th + 2)}" rx="${f1(4.5 * fz)}" class="mm-fr" style="stroke-width:${f1(2.2 * fz)}"/>`);
      }
    } else if (v.codes.length > 1) {
      o.push(`<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(6.2 * fz)}" class="mm-x" style="stroke-width:${f1(1.6 * fz)}"/>`);
      for (const li of ls) {
        if (stState(sid, li) === "done") {
          o.push(`<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(2.8 * fz)}" style="fill:${lnFill(li)}"/>`);
        }
      }
    } else {
      const li = ls[0];
      const st = stState(sid, li);
      o.push(`<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(4.4 * fz)}" style="fill:${st === "done" ? lnFill(li) : "var(--outl)"};stroke:${st === "off" ? "var(--rule)" : lnFill(li)};stroke-width:${f1((st === "todo" ? 2.2 : 1.5) * fz)}"/>`);
    }
    if (sid === tm.selSt || sid === here) {
      const a = sid === here ? 7 : 0;
      const w2 = ext[sid][0] - a;
      const h2 = ext[sid][1] - a;
      const r = Math.min(w2, h2);
      o.push(`<rect x="${f1(x - w2 - 7)}" y="${f1(y - h2 - 7)}" width="${f1(2 * w2 + 14)}" height="${f1(2 * h2 + 14)}" rx="${f1(r + 7)}" class="mm-ring${sid === here ? " here" : ""}" style="stroke:${sid === here ? lnFill(tm.cur) : "var(--ink)"}"/>`
        + `<rect x="${f1(x - w2 - 4)}" y="${f1(y - h2 - 4)}" width="${f1(2 * w2 + 8)}" height="${f1(2 * h2 + 8)}" rx="${f1(r + 4)}" class="mm-fr" style="stroke-width:2.8"/>`);
    }
    if (named.has(sid)) {
      const [bx, by, w, , anc] = labelBox(sid, sides[sid], en, fz, ext[sid]);
      const fzh = 13 * fz;
      const zx = anc === "start" ? bx : anc === "end" ? bx + w : bx + w / 2;
      o.push(`<text class="mm-z${lessonSt.has(sid) || ls.length > 1 ? " k" : ""}" x="${f1(zx)}" y="${f1(by + fzh * .88)}" text-anchor="${anc}" font-size="${f1(fzh)}">${mmEsc(v.zh)}</text>`);
      if (en) {
        o.push(`<text class="mm-e" x="${f1(zx)}" y="${f1(by + fzh + 8.5 * fz + .5)}" text-anchor="${anc}" font-size="${f1(8.5 * fz)}">${mmEsc(v.en)}</text>`);
      }
    }
    o.push("</g>");
  }
  return o.join("");
}

/* screen px per SVG unit decides the mode */
const mmScale = () => $("tmap").clientWidth / tm.view.w;
const modeAt = (s: number): MMMode => s >= .8 ? "tag" : s >= .4 ? "mini" : "far";

/** sets the view, and draws the map again only when the mode or what is picked changed (or force) */
function drawMap(force = false) {
  const svg = $("tmap").querySelector("svg");
  if (!svg || !tm.view.w) {
    return;
  }
  const mode = modeAt(mmScale() || 1);
  const key = mode + "|" + tm.selLine + "|" + tm.selSt + "|" + tm.cur;
  if (force || key !== tm.drawn) {
    svg.querySelector(".mm-g")!.innerHTML = mapSvg(mode);
    tm.drawn = key;
    $("tmap").dataset.mode = mode;
  }
  const v = tm.view;
  svg.setAttribute("viewBox", [v.x, v.y, v.w, v.h].map(f1).join(" "));
}

/** keeps the view on the map, between the whole map and close in, and the box's shape */
function clampView() {
  const box = $("tmap");
  const bw = box.clientWidth || 360;
  const bh = box.clientHeight || 400;
  const v = tm.view;
  const w = Math.min(Math.max(MM_W, MM_H * bw / bh), Math.max(bw / 2.6, v.w));
  const cx = v.x + v.w / 2;
  const cy = v.y + v.h / 2;
  v.w = w;
  v.h = w * bh / bw;
  v.x = Math.min(Math.max(cx - v.w / 2, -v.w / 3), MM_W - v.w * 2 / 3);
  v.y = Math.min(Math.max(cy - v.h / 2, -v.h / 3), MM_H - v.h * 2 / 3);
}

/** centres the view on a point (SVG units) at a scale (screen px per unit) */
function viewAt(x: number, y: number, s: number) {
  const box = $("tmap");
  if (!box.clientWidth) {
    return;
  }
  const bw = box.clientWidth || 360;
  const bh = box.clientHeight || 400;
  tm.view = { x: x - bw / s / 2, y: y - bh / s / 2, w: bw / s, h: bh / s };
  clampView();
  drawMap();
}

/** zooms by k round a point of the box (px from its top left; default its middle), which stays put */
function zoomBy(k: number, px?: number, py?: number) {
  const box = $("tmap");
  const v = tm.view;
  const fx = (px ?? box.clientWidth / 2) / box.clientWidth;
  const fy = (py ?? box.clientHeight / 2) / box.clientHeight;
  const ax = v.x + v.w * fx;
  const ay = v.y + v.h * fy;
  const w = v.w / k;
  const h = v.h / k;
  tm.view = { x: ax - w * fx, y: ay - h * fy, w, h };
  clampView();
  drawMap();
}

/** close in on the station you're at (or Taipei Main Station before any book) */
function mapHome() {
  const sid = hereSt() || "taipeimain";
  const [x, y] = mmP(METRO_STATIONS[sid].x, METRO_STATIONS[sid].y);
  viewAt(x, y, 1);
}

/* drag, pinch, scroll; a tap that hardly moved picks a station or a line, or puts back the whole map */
function mapGestures(svg: SVGSVGElement) {
  const pts = new Map<number, { x: number; y: number }>();
  let down: { x: number; y: number; t: number; moved: boolean } | null = null;
  let pinch = 0;
  svg.addEventListener("pointerdown", e => {
    svg.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    down = pts.size === 1 ? { x: e.clientX, y: e.clientY, t: Date.now(), moved: false } : null;
    if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      pinch = Math.hypot(a.x - b.x, a.y - b.y);
    }
  });
  svg.addEventListener("pointermove", e => {
    const p = pts.get(e.pointerId);
    if (!p) {
      return;
    }
    const r = svg.getBoundingClientRect();
    if (pts.size === 1) {
      if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) {
        down.moved = true;
      }
      if (!down || down.moved) {
        tm.view.x -= (e.clientX - p.x) * tm.view.w / r.width;
        tm.view.y -= (e.clientY - p.y) * tm.view.h / r.height;
        clampView();
        drawMap();
      }
    }
    p.x = e.clientX;
    p.y = e.clientY;
    if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch) {
        zoomBy(d / pinch, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
      }
      pinch = d;
    }
  });
  const up = (e: PointerEvent) => {
    pts.delete(e.pointerId);
    if (pts.size < 2) {
      pinch = 0;
    }
    if (e.type === "pointerup" && down && !down.moved && Date.now() - down.t < 600) {
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const st = el ? el.closest<SVGElement>("[data-st]") : null;
      const ln = el ? el.closest<SVGElement>("[data-line]") : null;
      if (st) {
        openStation(st.dataset.st!);
      } else if (ln) {
        openLine(+ln.dataset.line!);
      } else if (tm.selLine >= 0 || tm.selSt) {
        closePanel();
      }
    }
    down = null;
  };
  svg.addEventListener("pointerup", up);
  svg.addEventListener("pointercancel", up);
  svg.addEventListener("wheel", e => {
    e.preventDefault();
    const r = svg.getBoundingClientRect();
    zoomBy(Math.exp(-e.deltaY * (e.deltaMode ? 40 : 1) / 400), e.clientX - r.left, e.clientY - r.top);
  }, { passive: false });
}

/* a line's square badge: its Hanzi on its colour */
const lnBadge = (li: number) => `<span class="tp-bd" aria-hidden="true" style="background:${lnFill(li)};color:${lnOn(li)}">${METRO_LINES[li].short}</span>`;

/** a station's tag on line li for the panel and card: done (filled), todo (its line's outline) or other */
function rowTag(sid: string, li: number, st: string, big = false) {
  const c = METRO_STATIONS[sid].codes.find(x => codeLine(x) === li) || METRO_STATIONS[sid].codes[0];
  const [head, num] = tagParts(c);
  const cl = codeLine(c);
  return `<span class="tag${big ? " big" : ""}${st === "done" ? " ok" : ""}${st === "other" ? " ot" : ""}" aria-hidden="true" style="--ln:${lnFill(cl)};--ln-tx:${lnText(cl)};--on-ln:${lnOn(cl)}"><i>${head}</i><b>${num}</b></span>`;
}

/** the panel of line li: Depart, then its stations (canvas MT4-Line-A); a line with no book says so */
function openLine(li: number) {
  tm.selLine = li;
  tm.selSt = "";
  const l = METRO_LINES[li];
  const ml = tm.lines.get(li);
  const pan = $("tpan");
  const dn = ml ? ml.les.filter(x => x.ok).length : 0;
  let h = `<div class="tp-h">${lnBadge(li)}<div class="tp-t"><b lang="zh-TW">${l.zh}</b><small>${l.en}${ml ? " · " + mmEsc(ml.name) : ""}</small></div><button class="ib tp-x" type="button" aria-label="Close" title="Close">${ic("x")}</button></div>`;
  if (!ml || !ml.les.length || !METRO_BOOKS[li]) {
    h += `<p class="tp-no">${ml ? "This book has no lessons to ride as stations." : "No book rides this line yet."}</p>`;
    if (!ml) {
      h += '<button class="btn2 tp-add" type="button">+ Add deck</button>';
    }
  } else {
    const bs = METRO_BOOKS[li].stations;
    const nx = metroStopAt(li, ml.at + 1);
    h += `<div class="tp-pr"><span class="tp-bar"><i style="width:${(100 * dn / ml.les.length).toFixed(0)}%"></i></span><span>${dn} of ${ml.les.length} stamped</span></div>`
      + `<button class="btn tp-go" type="button">Depart${nx ? ` · <span lang="zh-TW">${nx.zh}</span> ${nx.code}` : ""}</button>`
      + '<ol class="tp-ls">' + ml.les.map((x, i) => {
        const sid = bs[i];
        if (!sid) {
          return "";
        }
        const s = METRO_STATIONS[sid];
        const nxt = i === ml.at && !x.ok;
        return `<li class="tp-r${x.ok ? " ok" : ""}${nxt ? " nx" : ""}"><button type="button" data-st="${sid}"><span class="tp-rail" aria-hidden="true"></span>${rowTag(sid, li, x.ok ? "done" : "todo")}`
          + `<span class="tp-n"><span><b lang="zh-TW">${s.zh}</b> <small>${mmEsc(s.en)}</small></span><small>${l.short}${String(i + 1).padStart(2, "0")} · <span lang="zh-TW">${mmEsc(METRO_BOOKS[li].titles[i] || "")}</span> · ${x.words} words</small></span>`
          + `${x.ok ? '<span class="tp-s">Stamped</span>' : nxt ? '<span class="tp-s nx">Next</span>' : ""}</button></li>`;
      }).join("") + "</ol>";
  }
  pan.innerHTML = h;
  pan.style.cssText = `--ln:${lnFill(li)};--ln-tx:${lnText(li)};--on-ln:${lnOn(li)}`;
  pan.setAttribute("aria-label", l.en);
  showPanel();
  pan.querySelector<HTMLElement>(".tp-x")!.onclick = closePanel;
  const add = pan.querySelector<HTMLElement>(".tp-add");
  if (add) {
    add.onclick = () => $("new").click();
  }
  const go = pan.querySelector<HTMLElement>(".tp-go");
  if (go && ml) {
    go.onclick = () => departFrom(ml.id, ml.les[ml.at].g);
  }
  pan.querySelectorAll<HTMLElement>(".tp-r button").forEach(b => b.onclick = () => openStation(b.dataset.st!, li));
  // the whole line in view, close enough for its tags
  const pts = METRO_ROUTES[l.code].flat().map(mmXY);
  const xs = pts.map(p => p[0]);
  const ys = pts.map(p => p[1]);
  const box = $("tmap");
  const s = Math.min(box.clientWidth / (Math.max(...xs) - Math.min(...xs) + 160), box.clientHeight / (Math.max(...ys) - Math.min(...ys) + 160));
  viewAt((Math.max(...xs) + Math.min(...xs)) / 2, (Math.max(...ys) + Math.min(...ys)) / 2, Math.max(s, .8));
}

/** a station's card: its codes, names, which lesson it is on your line, its stamp, Depart from here (canvas
    MT4-Station). pick: the line it was opened from */
function openStation(sid: string, pick = -1) {
  const v = METRO_STATIONS[sid];
  const ls = linesAt(sid);
  const lesOn = (li: number) => {
    const ml = tm.lines.get(li);
    const i = METRO_BOOKS[li] ? METRO_BOOKS[li].stations.indexOf(sid) : -1;
    return ml && i >= 0 && i < ml.les.length ? i : -1;
  };
  // the line it is a lesson of: the one it was opened from, the one picked, the one you ride, else any of yours
  const order = [pick, tm.selLine, tm.cur, ...ls].filter(li => li >= 0 && ls.includes(li));
  const li = order.find(x => lesOn(x) >= 0) ?? order[0] ?? ls[0];
  const i = lesOn(li);
  const ml = tm.lines.get(li);
  tm.selSt = sid;
  const pan = $("tpan");
  const tags = ls.map(x => rowTag(sid, x, x === li && ml && i >= 0 ? (ml.les[i].ok ? "done" : "todo") : "other", true)).join("");
  let h = `<div class="tp-h"><span class="tp-tags">${tags}</span><button class="ib tp-x" type="button" aria-label="Close" title="Close">${ic("x")}</button></div>`
    + `<div class="tp-sn"><div class="tp-nm"><b class="tp-zh" lang="zh-TW" style="--sz:${stopSize(v.zh)}">${v.zh}</b><span class="tp-en">${mmEsc(v.en)}</span>`;
  if (ml && i >= 0) {
    const x = ml.les[i];
    const bk = /^B(\d+)L/.exec(x.g);
    h += `<span class="tp-no2">${METRO_LINES[li].short}${String(i + 1).padStart(2, "0")} · ${bk ? "Book " + +bk[1] : mmEsc(ml.name)}, lesson ${i + 1}</span></div>`
      + `<span class="tp-ring${x.ok ? " ok" : ""}" aria-hidden="true" lang="zh-TW">第${i + 1}站</span></div>`
      + `<dl class="tp-dl"><div><dt>Lesson</dt><dd lang="zh-TW">${mmEsc(METRO_BOOKS[li].titles[i] || "")}</dd></div><div><dt>Words</dt><dd>${x.words}</dd></div>`
      + `<div class="w"><dt>Stamp</dt><dd>${x.ok ? "Stamped" : "Finish this lesson to stamp it."}</dd></div></dl>`
      + '<div class="tp-b"><button class="btn tp-go" type="button">Depart from here</button><button class="btn2 tp-ln" type="button">Line page</button></div>';
  } else {
    h += `</div></div><p class="tp-no">${ls.map(x => METRO_LINES[x].en).join(", ")}. Not a lesson of yours.</p>`;
  }
  pan.innerHTML = h;
  pan.style.cssText = `--ln:${lnFill(li)};--ln-tx:${lnText(li)};--on-ln:${lnOn(li)}`;
  pan.setAttribute("aria-label", v.en);
  showPanel();
  pan.querySelector<HTMLElement>(".tp-x")!.onclick = () => tm.selLine >= 0 ? openLine(tm.selLine) : closePanel();
  if (ml && i >= 0) {
    pan.querySelector<HTMLElement>(".tp-go")!.onclick = () => departFrom(ml.id, ml.les[i].g);
    pan.querySelector<HTMLElement>(".tp-ln")!.onclick = () => openDeck(ml.id);
  }
  drawMap();
}

function showPanel() {
  $("tpan").classList.remove("hid");
  $("trw").classList.add("pick");
}

function closePanel() {
  tm.selLine = -1;
  tm.selSt = "";
  $("tpan").classList.add("hid");
  $("trw").classList.remove("pick");
  drawMap();
}

/** rides one lesson of a book: its line page with that station picked, then Depart */
async function departFrom(id: string, g: string) {
  await openDeck(id);
  if ([...$("lf").options].some(x => x.value === g)) {
    pickLesson(g);
  }
  start();
}

/* the map. lines: your books, one per line (the one ridden last when two share it); cur: the line you rode last */
function paintTripMap(lines: MapLine[], cur: number) {
  const box = $("tmap");
  tm.lines = new Map(lines.map(l => [l.li, l]));
  tm.cur = cur;
  if (!box.querySelector("svg")) {
    box.innerHTML = '<svg role="img"><g class="mm-g"></g></svg><div class="mm-ctl">'
      + '<button class="ib" type="button" data-z="1" aria-label="Zoom in" title="Zoom in">' + ic("plus") + "</button>"
      + '<button class="ib" type="button" data-z="-1" aria-label="Zoom out" title="Zoom out">' + ic("minus") + "</button>"
      + '<button class="ib" type="button" data-z="0" aria-label="Where you are" title="Where you are">' + ic("target") + "</button></div>";
    mapGestures(box.querySelector("svg")!);
    // the box has no size while the tab is hidden, and changes with the window: start the view once it has one
    new ResizeObserver(() => {
      if (!box.clientWidth) {
        return;
      }
      if (tm.view.w) {
        clampView();
        drawMap();
      } else {
        mapHome();
      }
    }).observe(box);
    box.querySelectorAll<HTMLElement>(".mm-ctl button").forEach(b => b.onclick = () => {
      const z = +b.dataset.z!;
      if (z) {
        zoomBy(z > 0 ? 1.6 : 1 / 1.6);
      } else {
        mapHome();
      }
    });
  }
  const here = hereSt();
  const ml = tm.lines.get(cur);
  const where = here && ml ? " You are at station " + (ml.at + 1) + " of " + ml.les.length + ", " + METRO_STATIONS[here].en + ", on the " + METRO_LINES[cur].en + "." : "";
  box.querySelector("svg")!.setAttribute("aria-label", "Taipei Metro map." + (lines.length ? " Your lines: " + lines.map(l => METRO_LINES[l.li].en + " (" + l.name + ")").join(", ") + "." : "") + where);
  requestAnimationFrame(() => {
    drawMap(true);
    if (tm.selLine >= 0 && !$("tpan").classList.contains("hid")) {
      openLine(tm.selLine);
    }
  });
}
