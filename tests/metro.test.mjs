/* The Taipei Metro data (src/metro.ts) and the line colours in css/base.css (metro theme phase 2). No browser: the
   built script is run on its own, so these checks are quick. */
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import vm from "node:vm";
import { ROOT, DIST } from "../scripts/build.mjs";

let M;
let css;
before(async () => {
  const js = await readFile(join(DIST, "js", "metro.js"), "utf8");
  const ctx = {};
  vm.createContext(ctx);
  /* const at the top of a script is not a property of the context, so hand the four tables out at the end */
  vm.runInContext(js + "\nthis.out = { METRO_LINES, METRO_STATIONS, METRO_ROUTES, METRO_BOOKS };", ctx);
  /* plain data from this realm, so deepEqual compares values and not where the arrays were made */
  M = JSON.parse(JSON.stringify(ctx.out));
  css = await readFile(join(ROOT, "css", "base.css"), "utf8");
});

/* the lesson count of each ACICC book, from the lesson tags in decks/ACICC_BookN.apkg */
const LESSONS = [15, 15, 12, 12, 10, 10];
const isBend = (p) => Array.isArray(p);

test("the six lines are the books in order, each with its Chinese and English name and Hanzi", () => {
  assert.deepEqual(M.METRO_LINES.map(l => l.code), ["R", "G", "BL", "O", "Y", "BR"]);
  assert.deepEqual(M.METRO_LINES.map(l => l.short).join(""), "紅綠藍橘黃棕");
  for (const l of M.METRO_LINES) {
    assert.match(l.zh, /線$/);
    assert.match(l.en, / Line$/);
  }
  assert.deepEqual(M.METRO_BOOKS.map(b => b.line), M.METRO_LINES.map(l => l.code));
});

test("every route runs through known stations, and every station on a line carries that line's code", () => {
  const seen = new Set();
  for (const l of M.METRO_LINES) {
    const paths = M.METRO_ROUTES[l.code];
    assert.ok(paths && paths.length, l.code + " has a route");
    for (const p of paths) {
      for (const pt of p) {
        if (isBend(pt)) {
          continue;
        }
        const s = M.METRO_STATIONS[pt];
        assert.ok(s, pt + " is a station");
        assert.ok(s.codes.some(c => c.replace(/\d.*$/, "") === l.code), pt + " has a " + l.code + " code");
        seen.add(pt);
      }
    }
  }
  assert.deepEqual([...seen].sort(), Object.keys(M.METRO_STATIONS).sort(), "no station is off every route");
  const codes = Object.values(M.METRO_STATIONS).flatMap(s => s.codes);
  assert.equal(new Set(codes).size, codes.length, "no code is used twice");
});

test("each book has one station per lesson, in line order, with a title for every lesson", () => {
  M.METRO_BOOKS.forEach((b, i) => {
    assert.equal(b.stations.length, LESSONS[i], "Book " + (i + 1) + " stations");
    assert.equal(b.titles.length, LESSONS[i], "Book " + (i + 1) + " titles");
    assert.ok(b.titles.every(t => /\p{Script=Han}/u.test(t)), "Book " + (i + 1) + " titles are Chinese");
    assert.equal(new Set(b.stations).size, b.stations.length, "Book " + (i + 1) + " has no station twice");
    const main = M.METRO_ROUTES[b.line][0].filter(p => !isBend(p));
    const at = b.stations.map(s => main.indexOf(s));
    assert.ok(at.every(k => k >= 0), "Book " + (i + 1) + " stations are on its main line");
    const up = at.every((k, j) => j === 0 || k > at[j - 1]);
    const down = at.every((k, j) => j === 0 || k < at[j - 1]);
    assert.ok(up || down, "Book " + (i + 1) + " stations run in line order");
  });
});

/* the tokens of one colour block of base.css */
function block(start) {
  const from = css.indexOf(start);
  assert.ok(from >= 0, start);
  const body = css.slice(from, css.indexOf("}", from));
  return Object.fromEntries([...body.matchAll(/(--[\w-]+):([^;}]+)/g)].map(m => [m[1], m[2].trim().toLowerCase()]));
}

test("the line colours in base.css are the metro colours, light and dark, with a white or black outline", () => {
  const light = block(":root{--paper");
  const dark = block(':root[data-theme="dark"]{');
  const auto = block(':root:not([data-theme="light"]){');
  M.METRO_LINES.forEach((l, i) => {
    const n = "--l" + (i + 1);
    assert.equal(light[n], l.fill.toLowerCase(), n + " light");
    assert.equal(light[n + "-tx"], l.text.toLowerCase(), n + "-tx light");
    for (const d of [dark, auto]) {
      assert.equal(d[n], l.fillDark.toLowerCase(), n + " dark");
      assert.equal(d[n + "-tx"], l.textDark.toLowerCase(), n + "-tx dark");
    }
  });
  assert.equal(light["--outl"], "#fff");
  assert.equal(dark["--outl"], "#000");
  assert.equal(auto["--outl"], "#000");
});

/* WCAG contrast of two #rrggbb colours */
function lum(h) {
  const c = [1, 3, 5].map(k => parseInt(h.slice(k, k + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function contrast(a, b) {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => p - q);
  return (y + 0.05) / (x + 0.05);
}

test("each line's text colour reads on the paper and on cards, and text on each line colour reads too", () => {
  M.METRO_LINES.forEach(l => {
    for (const bg of ["#f6f4ee", "#ffffff"]) {
      assert.ok(contrast(l.text, bg) >= 4.5, l.code + " text on " + bg);
    }
    for (const bg of ["#131412", "#1d1f1b"]) {
      assert.ok(contrast(l.textDark, bg) >= 4.5, l.code + " dark text on " + bg);
    }
    assert.ok(contrast(l.fill, l.inkOn ? "#24231f" : "#ffffff") >= 4.5, l.code + " text on the fill");
    assert.ok(contrast(l.fillDark, "#131412") >= 4.5, l.code + " dark text on the fill");
  });
});
