/* "Draw after the answer": the practice pad under the answer. It uses the real hanzi-writer with small made-up stroke
   data (one straight stroke per character), so a mouse drag across the pad draws it. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { serveApp, openApp, closeBrowser, seed, startSession } from "./helpers/app.mjs";

let app;
before(async () => {
  app = await serveApp();
});
after(async () => {
  await closeBrowser();
  await app.close();
});

const cards = [
  { h: "一", p: "yī", e: "one", g: "B1L01" },
  { h: "一丁", p: "yī dīng", e: "a little", g: "B1L01" },
  { h: "人", p: "rén", e: "person", g: "B1L01" },
  { h: "大", p: "dà", e: "big", g: "B1L01" },
];
/* one horizontal stroke across the middle of the 1024-unit box (hanzi-writer's y axis points up, 900 at the top) */
const STROKE = { strokes: ["M 100 430 L 924 430 L 924 470 L 100 470 Z"], medians: [[[100, 450], [520, 450], [924, 450]]], radStrokes: [] };

async function fresh(local = {}, strokes = ["一", "丁", "人"]) {
  const o = await openApp(app);
  await seed(o.page, { cards, local: { si: "0", aa: "0", dr: "1", ...local } });
  await o.page.evaluate(async ([chars, data]) => {
    for (const ch of chars) {
      await dbPut("media", { id: "d1|hw|" + ch, d: new TextEncoder().encode(JSON.stringify(data)), t: "application/json" });
    }
  }, [strokes, STROKE]);
  return o;
}
const answer = async (page, v) => {
  await page.fill("#ansbox input", v);
  await page.click("#go");
  await page.waitForTimeout(500);
};
const padShown = (page) => page.isVisible("#draw");
/* drags across the pad at the height of the stroke's median */
async function drawStroke(page) {
  await page.waitForSelector("#drawb svg");
  const b = await page.locator("#drawb").boundingBox();
  const y = b.y + b.height * 0.44;
  await page.mouse.move(b.x + b.width * 0.16, y);
  await page.mouse.down();
  for (let k = 1; k <= 10; k++) {
    await page.mouse.move(b.x + b.width * (0.16 + 0.068 * k), y);
  }
  await page.mouse.up();
  await page.waitForTimeout(300);
}
const saved = (page) => page.evaluate(async () => JSON.stringify([prog.m, await dbAll("revs").catch(() => null), right, total, missed.length]));

test("off by default: no pad after an answer, and the Settings switch is off", async () => {
  const o = await openApp(app);
  await seed(o.page, { cards, local: { si: "0", aa: "0" } });
  assert.equal(await o.page.isChecked("#dr"), false);
  await startSession(o.page, "p");
  await answer(o.page, "yi1");
  assert.equal(await padShown(o.page), false);
  assert.deepEqual(o.errors, []);
});

test("the switch is saved", async () => {
  const o = await openApp(app);
  await seed(o.page, { cards, local: { si: "0" } });
  await o.page.evaluate(() => {
    $("dr").checked = true;
    $("dr").dispatchEvent(new Event("change"));
  });
  assert.equal(await o.page.evaluate(() => localStorage.getItem("dr")), "1");
  assert.deepEqual(o.errors, []);
});

test("after an answer the pad asks for the strokes; drawing them changes nothing saved, and Enter moves on", async () => {
  const { page, errors } = await fresh();
  await startSession(page, "p");
  assert.equal(await page.evaluate(() => cur.c.h), "一");
  await answer(page, "yi1");
  assert.equal(await padShown(page), true);
  assert.match(await page.innerText("#drawm"), /Draw the strokes in order/);
  const before = await saved(page);
  await drawStroke(page);
  assert.match(await page.innerText("#drawm"), /Done, no slips/);
  assert.equal(await page.innerText("#draws"), "Next");
  assert.equal(await saved(page), before, "progress, review log and score are untouched");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(400);
  assert.equal(await page.evaluate(() => cur.c.h), "一丁");
  assert.equal(await padShown(page), false, "the pad goes with the card");
  assert.deepEqual(errors, []);
});

test("a word with two characters is drawn one after the other", async () => {
  const { page, errors } = await fresh();
  await startSession(page, "p");
  await answer(page, "yi1");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(400);
  assert.equal(await page.evaluate(() => cur.c.h), "一丁");
  await answer(page, "yi1 ding1");
  assert.equal(await padShown(page), true);
  assert.match(await page.innerText("#drawm"), /Draw character 1 of 2/);
  assert.equal(await page.textContent("#drawc"), "一丁", "the characters, the one being drawn marked");
  await drawStroke(page);
  await page.waitForTimeout(600);
  assert.match(await page.innerText("#drawm"), /Draw character 2 of 2/);
  await drawStroke(page);
  assert.match(await page.innerText("#drawm"), /Done, no slips/);
  assert.deepEqual(errors, []);
});

test("Skip, Enter or Next before drawing moves on at once; a wrong answer gets the pad too", async () => {
  const { page, errors } = await fresh();
  await startSession(page, "p");
  await answer(page, "wrong");
  assert.equal(await padShown(page), true, "shown after a miss as well");
  await page.click("#draws");
  await page.waitForTimeout(400);
  assert.equal(await page.evaluate(() => cur.c.h), "一丁", "Skip goes to the next card");
  assert.equal(await page.evaluate(() => checked), false);

  await answer(page, "yi1 ding1");
  assert.equal(await padShown(page), true);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(400);
  assert.equal(await page.evaluate(() => cur.c.h), "人", "Enter goes to the next card");
  assert.equal(await padShown(page), false);
  assert.deepEqual(errors, []);
});

test("no stroke data for the word: no pad, and Auto-advance still moves on", async () => {
  const { page, errors } = await fresh({ aa: "1" }, []);
  await startSession(page, "p");
  await answer(page, "yi1");
  assert.equal(await padShown(page), false);
  await page.waitForTimeout(1700);
  assert.equal(await page.evaluate(() => cur.c.h), "一丁", "moved on by itself");
  assert.deepEqual(errors, []);
});

test("with Auto-advance, a right answer waits for the drawing, then moves on", async () => {
  const { page, errors } = await fresh({ aa: "1" });
  await startSession(page, "p");
  await answer(page, "yi1");
  await page.waitForTimeout(1700);
  assert.equal(await page.evaluate(() => cur.c.h), "一", "still drawing");
  await drawStroke(page);
  await page.waitForTimeout(1500);
  assert.equal(await page.evaluate(() => cur.c.h), "一丁");
  assert.deepEqual(errors, []);
});

test("not with the new-word writing step, which already draws the word", async () => {
  const { page, errors } = await fresh({ wr: "1" });
  await startSession(page, "p");
  await answer(page, "yi1");
  assert.equal(await page.evaluate(() => $("more").open), true, "the writing step opened");
  assert.equal(await padShown(page), false);
  assert.deepEqual(errors, []);
});

test("flashcards: the pad shows after the flip, Skip closes it, and grading still works", async () => {
  const DAY = 86400000;
  const prog = { m: { p: { 0: { b: 3, d: 1, s: 3, r: 3, w: 0, t: Date.now() - 5 * DAY } } } };
  const o = await openApp(app);
  await seed(o.page, { cards, prog, local: { si: "0", aa: "0", dr: "1", "mode@d1": "p" } });
  const { page, errors } = o;
  await page.evaluate(async (data) => {
    await dbPut("media", { id: "d1|hw|一", d: new TextEncoder().encode(JSON.stringify(data)), t: "application/json" });
  }, STROKE);
  await page.evaluate(() => openDeck("d1"));
  await page.waitForTimeout(250);
  await page.evaluate(() => $("pfc").click());
  await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => cur.c.h), "一");
  assert.equal(await padShown(page), false, "not before the flip");
  await page.keyboard.press(" ");
  await page.waitForTimeout(500);
  assert.equal(await padShown(page), true);
  await page.click("#draws");
  await page.waitForTimeout(200);
  assert.equal(await padShown(page), false);
  assert.equal(await page.isVisible("#fcr"), true, "the grade buttons are still there");
  await page.keyboard.press("3");
  await page.waitForTimeout(400);
  assert.ok(await page.evaluate(() => getRec(prog, "p", 0).t > Date.now() - 60000), "graded as usual");
  assert.deepEqual(errors, []);
});

test("a word with stroke data for only some characters gets no pad, rather than half the word", async () => {
  // 一丁: only 一 has stroke data here
  const { page, errors } = await fresh({}, ["一"]);
  await startSession(page, "p");
  await answer(page, "yi1");
  assert.equal(await padShown(page), true, "一 alone has its data");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(400);
  assert.equal(await page.evaluate(() => cur.c.h), "一丁");
  await answer(page, "yi1 ding1");
  assert.equal(await padShown(page), false);
  assert.deepEqual(errors, []);
});

test("ending a session while the pad is open closes it", async () => {
  const { page, errors } = await fresh();
  await startSession(page, "p");
  await answer(page, "yi1");
  assert.equal(await padShown(page), true);
  await page.click("#quit");
  await page.waitForTimeout(400);
  assert.equal(await page.evaluate(() => drawRun), null, "nothing left running");
  assert.equal(await page.evaluate(() => $("draw").classList.contains("hid") && !$("drawb").firstChild), true, "pad hidden and emptied");
  assert.deepEqual(errors, []);
});

test("Back shows the card before without the drawing pad (a copy of it drew blobs: its clip ids were removed)", async () => {
  const { page, errors } = await fresh();
  await startSession(page, "p");
  await answer(page, "yi1");
  await drawStroke(page);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(400);
  await page.click("#bk");
  await page.waitForTimeout(300);
  assert.equal(await page.isVisible("#peek"), true);
  assert.equal(await page.locator("#peek .draw").count(), 0, "no pad in the copy");
  assert.equal(await page.locator("#peek svg [clip-path]").count(), 0, "no clipped strokes left without their clip");
  assert.deepEqual(errors, []);
});
