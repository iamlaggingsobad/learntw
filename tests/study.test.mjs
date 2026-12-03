/* Studying: sessions, scheduling, undo, looking back, flashcards, the daily limit and the writing step. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { serveApp, openApp, closeBrowser, fixture, seed, startSession } from "./helpers/app.mjs";

let app, cards;
before(async () => {
  app = await serveApp();
  cards = await fixture("cards.json");
});
after(async () => {
  await closeBrowser();
  await app.close();
});

const DAY = 86400000;
async function fresh(local = {}, prog = null) {
  const o = await openApp(app);
  await seed(o.page, { cards, local: { si: "0", aa: "0", ...local }, prog });
  return o;
}
const answer = async (page, v) => {
  await page.fill("#ansbox input", v);
  await page.click("#go");
  await page.waitForTimeout(350);
};
const rec = (page) => page.evaluate(() => JSON.stringify(getRec(prog, sess.mk, cur.i)));
const daysUntilDue = (page) => page.evaluate(() => Math.round((getRec(prog, sess.mk, cur.i).d - sod()) / DAY));

test("a right answer is recorded and scheduled by FSRS; Simple uses the step ladder", async () => {
  const { page, errors } = await fresh();
  await startSession(page, "p");
  await answer(page, await page.evaluate(() => cur.c.p));
  assert.match(await page.getAttribute("#fb", "class"), /\bok\b/);
  const r = JSON.parse(await rec(page));
  assert.equal(r.s, 1);
  assert.ok(r.S > 0 && r.D > 0, "FSRS state saved");
  assert.equal(await daysUntilDue(page), 3, "first good answer: about 3 days");

  await page.evaluate(() => localStorage.setItem("sched", "simple"));
  await page.click("#go");
  await page.waitForTimeout(300);
  await answer(page, await page.evaluate(() => cur.c.p));
  assert.equal(await daysUntilDue(page), 1, "Simple ladder: first step is 1 day");
  assert.deepEqual(errors, []);
});

test("a wrong answer comes back in the same session and can be undone", async () => {
  const { page, errors } = await fresh();
  await startSession(page, "p");
  const word = await page.evaluate(() => cur.c.h);
  await answer(page, "wrong");
  assert.match(await page.getAttribute("#fb", "class"), /\bbad\b/);
  assert.ok(await page.evaluate((w) => queue.slice(0, 4).some((x) => x.c.h === w), word), "it's queued again");
  assert.ok(await page.isVisible("#undo"));

  await page.keyboard.press("u");
  await page.waitForTimeout(350);
  assert.equal(await page.evaluate(() => cur.c.h), word, "back on the same card");
  assert.equal(await page.evaluate(() => checked), false, "ready to answer again");
  assert.equal(await rec(page), "null", "its record is gone");
  assert.equal(await page.evaluate(() => total), 0);
  assert.equal(await page.evaluate(() => dbGet("log", today()).then((l) => l.n)), 0, "today's count went back");
  assert.deepEqual(errors, []);
});

test("Back shows the card before without changing anything", async () => {
  const { page, errors } = await fresh();
  await startSession(page, "p");
  const first = await page.evaluate(() => cur.c.h);
  const meaning = await page.evaluate(() => cur.c.e);
  await answer(page, await page.evaluate(() => cur.c.p));
  await page.click("#go");
  await page.waitForTimeout(300);
  await page.click("#bk");
  await page.waitForTimeout(300);
  assert.equal(await page.isVisible("#peek"), true);
  assert.ok((await page.innerText("#peek")).includes(meaning), "shows that card");
  assert.match(await page.innerText(".pk-tag"), /The card before/);
  await page.click("#pret");
  await page.waitForTimeout(200);
  assert.equal(await page.isVisible("#peek"), false);
  assert.notEqual(await page.evaluate(() => cur.c.h), first, "still on the current card");
  assert.deepEqual(errors, []);
});

test("new words are tagged with their lesson; the daily limit caps new words", async () => {
  const { page, errors } = await fresh({ nwcap: "3" });
  await startSession(page, "h");
  assert.match(await page.innerText("#qtag"), /New word/);
  assert.match(await page.innerText("#qtag"), /Lesson 1/);
  assert.equal(await page.evaluate(() => queue.length + 1), 3, "only 3 new words today");
  assert.deepEqual(errors, []);
});

test("flashcards: flip, rate, and Again brings the card back", async () => {
  const prog = { m: { e: { 0: { b: 3, d: 1, s: 3, r: 3, w: 0, t: Date.now() - 5 * DAY } } } };
  const { page, errors } = await fresh({ "mode@d1": "e" }, prog);
  await page.evaluate(() => openDeck("d1"));
  await page.waitForTimeout(250);
  await page.evaluate(() => $("pfc").click());
  await page.waitForTimeout(400);
  assert.equal(await page.evaluate(() => sess.fc), true);
  assert.equal(await page.locator("#ansbox input").count(), 0, "nothing to type");
  await page.keyboard.press("Space");
  await page.waitForTimeout(300);
  assert.equal(await page.isVisible("#fcr"), true, "rating buttons after flipping");
  const word = await page.evaluate(() => cur.c.h);
  await page.click("#fcr .g1");
  await page.waitForTimeout(300);
  assert.ok(await page.evaluate((w) => queue.slice(0, 4).some((x) => x.c.h === w), word), "Again: back in a few cards");
  await page.click("#go");
  await page.waitForTimeout(250);
  await page.keyboard.press("3");
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => right), 1);
  assert.deepEqual(errors, []);
});

test("a finished lesson moves the Today ticket on to the next lesson", async () => {
  const done = Object.fromEntries([...Array(7).keys()].map((i) => [i, { b: 2, d: 9e12, s: 2, r: 2, w: 0, t: 1 }]));
  const { page, errors } = await fresh({ "lr_d1": "B1L01|B1L01", "mode@d1": "h" }, { m: { h: done } });
  assert.match(await page.innerText("#tks"), /Lesson 2/);
  await page.click("#allbtn");
  await page.waitForTimeout(600);
  assert.equal(await page.evaluate(() => localStorage.getItem("lr_d1")), "B1L02|B1L02");
  assert.equal(await page.evaluate(() => cur.c.g), "B1L02");
  assert.deepEqual(errors, []);
});
