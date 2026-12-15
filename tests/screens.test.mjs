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

test("This week: a board with a departure row per day; All stats turns its numbers to the month and opens the timetable", async () => {
  const o = await openApp(app, { device: PHONE, clock: NOW, init: SEEDED, reducedMotion: "reduce" });
  await seed(o.page, { cards, logs: [{ id: "2026-11-30", n: 25, ok: 20 }, { id: "2026-12-01", n: 12, ok: 9 }], local: { si: "0", aa: "0", rb: "0", seenV: "v999.0.0", iosTip: "1" } });
  const { page, context, errors } = o;
  await settle(page);
  const rows = () => page.$$eval("#tdws .dep tbody tr", trs => trs.map(t => t.className + "|" + t.innerText.replace(/\s+/g, " ").trim()));
  const r = await rows();
  assert.equal(r.length, 7, "Monday to Sunday");
  assert.match(r[0], /^met\|Mon 30 25 80% 準點 On time$/, "last Monday met the goal");
  assert.match(r[1], /^now\|Tue 1 12 75% 候車 Today$/, "today waits on the platform");
  assert.match(r[2], /^fut\|Wed 2 — — 待發 Upcoming$/);
  const first = () => page.$eval("#tdws .ws", w => w.innerText.replace(/\s+/g, " ").trim());
  assert.equal(await first(), "本週 37 Answers");
  await page.click("#calt>span:last-child");
  await page.waitForTimeout(500);
  assert.equal(await first(), "本月 12 Answers", "the month's answers, not the week's");
  const m = await page.evaluate(() => {
    const td = document.querySelector("#hm .cd.now");
    const dep = document.querySelector("#tdws .dep-x").getBoundingClientRect();
    return { b: td.querySelector("b").textContent, ring: getComputedStyle(td).boxShadow, h: td.getBoundingClientRect().height, dep: dep.height };
  });
  assert.equal(m.b, "12", "today's answers in the timetable");
  assert.match(m.ring, /inset/, "today is ringed");
  assert.ok(m.h > 30, `the timetable is open (${m.h})`);
  assert.ok(m.dep < 1, `the week's rows fold away (${m.dep})`);
  await page.click("#calt>span:first-child");
  await page.waitForTimeout(500);
  assert.equal(await first(), "本週 37 Answers");
  assert.ok(await page.$eval("#hm", h => h.getBoundingClientRect().height) < 1, "the timetable folds away again");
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
