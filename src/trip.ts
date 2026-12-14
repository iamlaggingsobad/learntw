/* LearnTW · The Trip tab's map: the six lines round Taiwan, metro style.

   - Each line runs through its own part of the island (北 north, 中 central, 南 south, 東 east, the islands, the
     mountains); the shapes are fixed, the stations on them are the lessons of the book riding that line.
   - A line with no book is drawn faint. Stamped stations are filled; the next station of the line you rode last has a
     ring and "You are here".
   - The map is a picture (one label for screen readers); the list of lines under it is what you tap. */

/* the map's lines in viewBox 0 0 358 300 (the "Trip map" board), the label of each and the part of Taiwan it rides */
const TRIP_MAP: { pts: [number, number][]; lab: [number, number, "start" | "middle" | "end"]; reg: string }[] = [
  { pts: [[142, 100], [142, 66], [184, 24], [254, 24], [296, 66], [296, 100]], lab: [219, 14, "middle"], reg: "North" },
  { pts: [[142, 220], [142, 100]], lab: [132, 128, "end"], reg: "Central" },
  { pts: [[296, 234], [254, 276], [184, 276], [142, 234], [142, 220]], lab: [219, 294, "middle"], reg: "South" },
  { pts: [[296, 100], [296, 234]], lab: [306, 200, "start"], reg: "East" },
  { pts: [[142, 190], [104, 190], [80, 214], [80, 262]], lab: [70, 282, "middle"], reg: "Islands" },
  { pts: [[142, 160], [296, 160]], lab: [219, 152, "middle"], reg: "Mountains" },
];
/* where lines meet */
const TRIP_X: [number, number][] = [[142, 100], [296, 100], [296, 234], [142, 220], [142, 160], [296, 160], [142, 190]];
const lineRegion = (li: number) => TRIP_MAP[li] ? TRIP_MAP[li].reg : "";
/* a line's text colour: 藤黃 is too light for text on paper, so it has its own darker one */
const lnTx = (li: number) => li === 1 ? "var(--l2-tx)" : "var(--l" + (li + 1) + ")";

/* n points spread evenly along a polyline, half a gap in from each end (the ends are interchanges) */
function alongLine(pts: [number, number][], n: number): [number, number][] {
  const seg = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
  const len = seg.reduce((a, x) => a + x, 0);
  const out: [number, number][] = [];
  for (let k = 0; k < n; k++) {
    let t = len * (k + .5) / n;
    let i = 0;
    while (i < seg.length - 1 && t > seg[i]) {
      t -= seg[i];
      i++;
    }
    const f = seg[i] ? t / seg[i] : 0;
    out.push([pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f]);
  }
  return out;
}

/** a line on the map: its stations (done = stamped), the one you are at (-1: none) */
interface MapLine {
  li: number;
  st: boolean[];
  at: number;
  name: string;
}

/* the map. lines: the lines that have a book (one per colour: the book ridden last, else the first); cur: the line
   you rode last */
function paintTripMap(lines: MapLine[], cur: number) {
  const box = $("tmap");
  const by = new Map(lines.map(l => [l.li, l]));
  const f = (n: number) => n.toFixed(1);
  let s = '<path class="tm-land" d="M184 24 L254 24 L296 66 L296 234 L254 276 L184 276 L142 234 L142 66 Z"/>';
  TRIP_MAP.forEach((m, li) => {
    const op = !by.has(li) ? ".28" : li === cur ? "1" : ".85";
    s += `<polyline points="${m.pts.map(p => p.join(",")).join(" ")}" style="stroke:var(--l${li + 1})" opacity="${op}"/>`;
  });
  TRIP_MAP.forEach((m, li) => {
    const l = by.get(li);
    if (!l || !l.st.length) {
      return;
    }
    alongLine(m.pts, l.st.length).forEach((p, i) => {
      s += `<circle class="tm-st" cx="${f(p[0])}" cy="${f(p[1])}" r="3.6" style="stroke:var(--l${li + 1});fill:${l.st[i] ? "var(--l" + (li + 1) + ")" : "var(--card)"}"/>`;
    });
  });
  TRIP_X.forEach(p => s += `<circle class="tm-x" cx="${p[0]}" cy="${p[1]}" r="6"/>`);
  const here = by.get(cur);
  let where = "";
  if (here && here.at >= 0) {
    const [x, y] = alongLine(TRIP_MAP[cur].pts, here.st.length)[here.at];
    const lx = x - 92 >= 2 ? x - 92 : Math.min(x + 14, 358 - 80);
    s += `<circle cx="${f(x)}" cy="${f(y)}" r="11" style="fill:var(--l${cur + 1})" opacity=".25"/><circle class="tm-here" cx="${f(x)}" cy="${f(y)}" r="6.5" style="stroke:var(--l${cur + 1})"/>`
      + `<g class="tm-pin" transform="translate(${f(lx)} ${f(Math.max(0, y - 12))})"><rect width="78" height="24" rx="12"/><text x="39" y="16.5" text-anchor="middle">You are here</text></g>`;
    where = " You are at station " + (here.at + 1) + " of " + here.st.length + " on the " + OB_LINES[cur].nm + " line, in the " + lineRegion(cur).toLowerCase() + ".";
  }
  TRIP_MAP.forEach((m, li) => {
    const [x, y, a] = m.lab;
    s += `<text class="tm-lab" x="${x}" y="${y}" text-anchor="${a}" style="fill:${lnTx(li)}"${by.has(li) ? "" : ' opacity=".6"'}>${OB_LINES[li].nm}<tspan class="tm-reg"> ${m.reg}</tspan></text>`;
  });
  box.innerHTML = `<svg viewBox="0 0 358 300" role="img">${s}</svg>`;
  box.querySelector("svg")!.setAttribute("aria-label", "Map of the six lines round Taiwan." + (lines.length ? " Your lines: " + lines.map(l => OB_LINES[l.li].nm + " (" + l.name + ")").join(", ") + "." : "") + where);
}
