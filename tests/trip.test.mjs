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

test("Stamps: a card per line, its stations with the 滿分 seal, milestones; every earned stamp shows", async () => {
  const got = { "L:ACICC_Book1:B1L01": "2026-12-01", "M:ACICC_Book1:B1L01": "2026-12-01", first: "2026-11-30", "streak:3": "2026-12-02" };
  const { page, context, errors } = await app0({ stamps: JSON.stringify(got), lastDeck: "d1" }, lessonOneDone());
  await page.tap("#tbbook");
  await page.waitForTimeout(400);
  assert.equal(await page.innerText("#bkn"), "1 of 6 collected · 1 with a 滿分 seal");
  assert.equal(await page.isVisible("#bkx"), false, "not the empty book");
  const lines = page.locator("#bkl .bkln");
  assert.equal(await lines.count(), 2, "the line and the milestones");
  assert.match(await lines.nth(0).innerText(), /淡水信義線\s*Book 1/);
  assert.match(await lines.nth(0).innerText(), /Latest 淡水 · next 紅樹林/);
  assert.match(await lines.nth(0).innerText(), /1\s*\/\s*6/);
  assert.equal(await lines.nth(0).locator(".bk-row i.ok").count(), 1);
  assert.equal(await page.isVisible("#bkb"), false, "the stamps open from a line");
  await lines.nth(0).click();
  assert.equal(await page.isVisible("#bkl"), false);
  assert.match(await page.innerText("#bkhd"), /淡水信義線\s+Tamsui-Xinyi Line · Book 1\s+1 of 6/);
  assert.equal(await page.locator("#bkb .bkcell").count(), 7, "6 stations and the whole book");
  assert.equal(await page.locator("#bkb .bkcell:not(.no)").count(), 1);
  assert.equal(await page.locator("#bkb .bkcell").first().locator(".bk-seal").count(), 1, "滿分 seal on station 1");
  assert.match(await page.locator("#bkb .bkcell").first().innerText(), /淡水\s+Dec 1 · 滿分/);
  assert.match(await page.locator("#bkb .bkcell:nth-child(2)").innerText(), /02\s+紅樹林\s+Next stop/);
  /* every stamp the catalog says is earned shows earned in its group */
  const want = await page.evaluate(async () => {
    const g = stampsGot();
    return (await stampCatalog()).filter((o) => o.ok || g[o.id]).length;
  });
  let seen = 0;
  for (let i = 0; i < 2; i++) {
    await page.click("#bkall");
    await lines.nth(i).click();
    seen += await page.locator("#bkb .bkcell:not(.no)").count();
  }
  assert.equal(seen, want);
  assert.match(await page.innerText("#bkb"), /First session[\s\S]*3-day streak/);
  assert.deepEqual(errors, []);
  await context.close();
});

test("Stamps, nothing collected: the empty book and the way to station 01 (dark mode too)", async () => {
  const { page, context, errors } = await app0({ lastDeck: "d1" }, null, { colorScheme: "dark" });
  await page.tap("#tbbook");
  await page.waitForTimeout(400);
  assert.equal(await page.isVisible("#bkx"), true);
  assert.equal(await page.isVisible("#bkl"), false);
  assert.match(await page.innerText("#bkx"), /Your book is empty/);
  assert.match(await page.innerText("#bkx"), /Station 01 is 淡水 Tamsui/);
  assert.equal(await page.innerText("#bkgo"), "Depart for 淡水");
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
