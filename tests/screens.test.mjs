/* The key screens on a phone, checked twice: what must be on screen (the acceptance checks, as asserts), then a
   screenshot compared with the last good one (tests/helpers/screens.mjs). An iPhone in WebKit, an Android phone in
   Chromium: run `npm test` and `npm run test:webkit`.
   Screens: home, the answer card with the example sentence's pinyin and meaning, Hint and More help, the measure
   word drill, Settings. The clock and Math.random are fixed so the same screen always looks the same. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { serveApp, openApp, closeBrowser, fixture, seed, startSession, PHONE, openLines } from "./helpers/app.mjs";
import { matchScreen } from "./helpers/screens.mjs";

let app, cards;
before(async () => {
  app = await serveApp();
  cards = await fixture("cards.json");
});
after(async () => {
  await closeBrowser();
  await app.close();
});

/* seenV: no "Updated to …" note, which would change with every release; iosTip: the iPhone tip already seen */
/* the same "random" numbers every run (mulberry32) */
const SEEDED = `(() => {
  let a = 12345;
  Math.random = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
})();`;
const NOW = new Date("2026-12-01T09:00:00+08:00");

async function phone(deck = cards) {
  const o = await openApp(app, { device: PHONE, clock: NOW, init: SEEDED, reducedMotion: "reduce" });
  await seed(o.page, { cards: deck, local: { si: "0", aa: "0", rb: "0", seenV: "v999.0.0", iosTip: "1" } });
  return o;
}
/* waits for fonts and for anything that fades in */
const settle = async (page) => {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
};
const visibleText = (page, sel) => page.locator(sel).first().innerText();

test("home: the book, its counts and Start", async () => {
  const { page, context, errors } = await phone();
  await settle(page);
  await matchScreen(page, "home");
  /* acceptance: the installed book is listed under Trip, with what's due or new */
  await page.click("#tbtrip");
  await settle(page);
  await openLines(page);
  await settle(page);
  assert.match(await visibleText(page, "#decks"), /Book 1|ACICC/);
  await matchScreen(page, "trip");
  assert.deepEqual(errors, []);
  await context.close();
});

test("This week: today's mark sits whole inside the week strip, its ring and ink one square in the middle", async () => {
  /* a phone cut the bottom edge off today's box: it was the day's own border, flush with the strip's clip */
  const o = await openApp(app, { device: PHONE, clock: NOW, init: SEEDED, reducedMotion: "reduce" });
  await seed(o.page, { cards, logs: [{ id: "2026-12-01", n: 12, ok: 9 }], local: { si: "0", aa: "0", rb: "0", seenV: "v999.0.0", iosTip: "1" } });
  const { page, context, errors } = o;
  await settle(page);
  const m = await page.evaluate(() => {
    const td = document.querySelector("#tdwk .cd.now");
    const c = td.getBoundingClientRect();
    const clip = td.closest(".cal-clip").getBoundingClientRect();
    const ring = getComputedStyle(td, "::after");
    const ink = getComputedStyle(td, "::before");
    const w = parseFloat(ring.width);
    const mid = c.top + c.height / 2;
    const g = td.parentElement.getBoundingClientRect();
    const where = `cell ${c.top - clip.top}..${c.bottom - clip.top} (h ${c.height}), grid at ${g.top - clip.top}, strip h ${clip.height}, ring ${ring.width}×${ring.height}, wk ${getComputedStyle(td.closest(".cal-clip")).getPropertyValue("--wk")}, grid ${getComputedStyle(td.parentElement).transform}`;
    return { where, cellIn: c.top >= clip.top - .5 && c.bottom <= clip.bottom + .5, on: td.classList.contains("on"), ring: ring.display, w, ink: parseFloat(ink.width), tilt: ink.transform, top: mid - w / 2 - clip.top, bottom: clip.bottom - (mid + w / 2), border: getComputedStyle(td).borderBottomWidth === "0px" || getComputedStyle(td).borderBottomColor === "rgba(0, 0, 0, 0)" };
  });
  assert.ok(m.cellIn, `today's day sits whole inside the week strip: ${m.where}`);
  assert.equal(m.on, true, "today has answers, so it has its ink");
  assert.equal(m.ring, "block", "and the today ring");
  assert.equal(m.ink, m.w, "the same square");
  assert.ok(["none", "matrix(1, 0, 0, 1, 0, 0)"].includes(m.tilt), `today's ink isn't tilted inside its ring (${m.tilt})`);
  assert.ok(m.top >= 3 && m.bottom >= 3, `the ring has room above and below inside the strip (${m.top}, ${m.bottom})`);
  assert.equal(m.border, true, "the cell draws no box of its own");
  assert.deepEqual(errors, []);
  await context.close();
});

test("answer card: a wrong answer shows the word and the example sentence with its pinyin and meaning", async () => {
  const { page, context, errors } = await phone([cards[1]]);
  await startSession(page, "e");
  await page.fill("#ansbox input", "a woman from Vietnam");
  await page.click("#go");
  await page.waitForSelector("#fb.bad");
  await settle(page);
  const card = await page.innerText("#quiz");
  /* acceptance: the right answer, the example in hanzi, its pinyin and its English are all on screen */
  for (const t of ["a man from Taiwan", "李明華是來自台灣的優秀工程師", "yōu xiù gōng chéng shī", "Li Minghua is an outstanding engineer from Taiwan."]) {
    assert.ok(card.includes(t), "on the answer card: " + t + "\n---\n" + card);
  }
  await matchScreen(page, "answer-card");
  assert.deepEqual(errors, []);
  await context.close();
});

test("Hint, then More help: part of the answer, never all of it", async () => {
  const { page, context, errors } = await phone([cards[1]]);
  await startSession(page, "h");
  await page.click("#hint");
  await settle(page);
  /* acceptance: Hint shows a start of the word, not the word */
  const hint = await page.textContent("#hb");
  assert.ok(!hint.includes("李明華"), "Hint gives the answer away: " + hint);
  await matchScreen(page, "hint");
  await page.click("#hint");
  await settle(page);
  /* acceptance: More help shows the rest of the card with the answer half blanked out */
  const ip = await page.innerText("#ip");
  assert.ok(!ip.includes("李明華"), "More help gives the answer away: " + ip);
  assert.ok(ip.includes("李明"), "More help shows the start of the hanzi: " + ip);
  await matchScreen(page, "more-help");
  assert.deepEqual(errors, []);
  await context.close();
});

test("measure word drill: a noun and the measure words to choose from", async () => {
  const card = (h, p, e, ps) => ({ h, p, e, ps, g: "B1L01", x: "", xe: "", xp: "", a: "" });
  const deck = [
    card("本", "běn", "measure word for books", "M"),
    card("書", "shū", "book", "N"),
    card("杯", "bēi", "cup", "M"),
    card("茶", "chá", "tea", "N"),
    card("個", "ge", "general measure word", "M"),
    card("朋友", "péng yǒu", "friend", "N"),
    card("張", "zhāng", "measure word for flat objects", "M"),
    card("照片", "zhào piàn", "photo", "N"),
  ];
  const { page, context, errors } = await phone(deck);
  await page.evaluate(() => openDeck("d1"));
  await page.waitForTimeout(250);
  await page.evaluate(() => $("pmw").click());
  await page.waitForFunction(() => typeof mw === "object" && mw && mw.cur);
  await settle(page);
  /* acceptance: the noun is shown and the right measure word is one of the choices */
  const q = await page.evaluate(() => ({ noun: mw.cur.noun.h, right: mw.cur.m.h, opts: mw.opts.map((o) => o.m.h) }));
  assert.ok(q.opts.includes(q.right), JSON.stringify(q));
  assert.ok((await page.innerText("body")).includes(q.noun), "the noun is on screen");
  await matchScreen(page, "measure-word-drill");
  assert.deepEqual(errors, []);
  await context.close();
});

test("Settings", async () => {
  const { page, context, errors } = await phone();
  await page.evaluate(() => openSettings());
  await settle(page);
  /* acceptance: Settings is open and readable */
  assert.match(await page.innerText("body"), /Settings/);
  /* the build (a commit hash) changes with every commit: keep it out of the picture */
  await page.evaluate(() => {
    $("setv").textContent = $("setv").textContent.replace(/ \(\S+\)$/, "");
  });
  await matchScreen(page, "settings");
  assert.deepEqual(errors, []);
  await context.close();
});
