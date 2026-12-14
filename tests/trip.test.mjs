/* The Trip tab's map and list of lines, and the Stamps tab (UI revamp phase 7): every stamp the old stamp book showed
   is in the new grid, the 滿分 seal on a station, and the empty book. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { serveApp, openApp, closeBrowser, fixture, seed } from "./helpers/app.mjs";

let app, cards;
before(async () => {
  app = await serveApp();
  cards = await fixture("cards.json");
});
after(async () => {
  await closeBrowser();
  await app.close();
});

/* every word of Lesson 1 learned (its stamp is earned): cards 0-6 are Lesson 1 */
const lessonOneDone = () => ({ m: { h: Object.fromEntries([...Array(7).keys()].map((i) => [i, { b: 2, d: 9e12, s: 2, r: 2, w: 0, t: 1 }])) } });

async function app0(local = {}, prog = null, opts = {}) {
  const o = await openApp(app, { device: "android", ...opts });
  await seed(o.page, { cards, prog, local: { si: "0", ob: "1", stampsInit: "1", ...local } });
  return o;
}

test("Trip: the map of the six lines with your stations, and the list of lines", async () => {
  const stamps = JSON.stringify({ "L:ACICC_Book1:B1L01": "2026-12-01" });
  const { page, context, errors } = await app0({ stamps, lastDeck: "d1" }, lessonOneDone());
  await page.evaluate(() => trip());
  await page.waitForTimeout(400);
  assert.equal(await page.innerText("#trc"), "1 of 6 stamps");
  assert.equal(await page.isVisible("#tmap svg"), true, "the map shows");
  assert.equal(await page.locator("#tmap polyline").count(), 6, "six lines");
  assert.equal(await page.locator("#tmap .tm-st").count(), 6, "one station per lesson of the book");
  assert.match(await page.getAttribute("#tmap svg", "aria-label"), /You are at station 2 of 6 on the Tamsui-Xinyi Line/);
  assert.match(await page.textContent("#tmap .tm-pin"), /You are here/);
  const row = page.locator("#decks .deck").first();
  assert.match(await row.innerText(), /淡水信義線/);
  assert.match(await row.innerText(), /ACICC Book 1 · North/);
  assert.match(await row.innerText(), /1\/6/);
  await row.tap();
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => document.querySelector("#tabs [aria-current]")?.dataset.tab), "trip", "a line's page sits under Trip");
  assert.equal(await page.isVisible("#dk"), true);
  assert.deepEqual(errors, []);
  await context.close();
});

test("Stamps: chips per line, the stations with the 滿分 seal, milestones; every earned stamp shows", async () => {
  const got = { "L:ACICC_Book1:B1L01": "2026-12-01", "M:ACICC_Book1:B1L01": "2026-12-01", first: "2026-11-30", "streak:3": "2026-12-02" };
  const { page, context, errors } = await app0({ stamps: JSON.stringify(got), lastDeck: "d1" }, lessonOneDone());
  await page.tap("#tbbook");
  await page.waitForTimeout(400);
  assert.equal(await page.innerText("#bkn"), "1 of 6 collected · 1 with a 滿分 seal");
  assert.equal(await page.isVisible("#bkx"), false, "not the empty book");
  const chips = page.locator("#bktabs .bkchip");
  assert.equal(await chips.count(), 2, "the line and the milestones");
  assert.match(await chips.nth(0).innerText(), /淡水信義線 1\/6/);
  assert.equal(await chips.nth(0).getAttribute("aria-selected"), "true");
  assert.equal(await page.locator("#bkb .bkcell").count(), 7, "6 stations and the whole book");
  assert.equal(await page.locator("#bkb .bkcell:not(.no)").count(), 1);
  assert.equal(await page.locator("#bkb .bkcell").first().locator(".bk-seal").count(), 1, "滿分 seal on station 1");
  assert.match(await page.locator("#bkb .bkcell").first().innerText(), /Lesson 1\s+Dec 1 · 滿分/);
  assert.equal(await page.innerText("#bkb .bkcell:nth-child(2) .bk-slot"), "02");
  /* every stamp the catalog says is earned shows earned in its group */
  const want = await page.evaluate(async () => {
    const g = stampsGot();
    return (await stampCatalog()).filter((o) => o.ok || g[o.id]).map((o) => o.grp + "|" + o.label);
  });
  const seen = [];
  for (let i = 0; i < 2; i++) {
    await chips.nth(i).click();
    const grp = await chips.nth(i).getAttribute("data-g");
    for (const t of await page.locator("#bkb .bkcell:not(.no) b").allInnerTexts()) {
      seen.push(grp + "|" + t);
    }
  }
  assert.deepEqual(seen.sort(), want.sort());
  assert.ok(seen.includes("Milestones|First session") && seen.includes("Milestones|3-day streak"));
  assert.deepEqual(errors, []);
  await context.close();
});

test("Stamps, nothing collected: the empty book and the way to station 01 (dark mode too)", async () => {
  const { page, context, errors } = await app0({ lastDeck: "d1" }, null, { colorScheme: "dark" });
  await page.tap("#tbbook");
  await page.waitForTimeout(400);
  assert.equal(await page.isVisible("#bkx"), true);
  assert.equal(await page.isVisible("#bktabs"), false);
  assert.match(await page.innerText("#bkx"), /Your book is empty/);
  assert.match(await page.innerText("#bkx"), /Station 01 is Lesson 1/);
  assert.equal(await page.innerText("#bkgo"), "Depart for Lesson 1");
  await page.tap("#bkgo");
  await page.waitForTimeout(600);
  assert.equal(await page.isVisible("#quiz"), true, "the ride starts");
  assert.deepEqual(errors, []);
  await context.close();
});

test("a perfect ride on a station records its 滿分 seal", async () => {
  const { page, context, errors } = await app0({ lastDeck: "d1" });
  await page.evaluate(async () => {
    await openDeck("d1");
    cur = { i: 0, c: deck.cards[0] };
    await finishSession({ right: 6, total: 6 });
  });
  const g = await page.evaluate(() => stampsGot());
  assert.ok(g["M:ACICC_Book1:" + (await page.evaluate(() => deck.cards[0].g))], "the seal is kept with the stamps");
  assert.deepEqual(errors, []);
  await context.close();
});
