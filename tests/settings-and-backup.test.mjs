/* Settings, tone colours and zhuyin, and backup files. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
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

test("closing Settings without changes doesn't redraw the home screen", async () => {
  const { page, errors } = await openApp(app);
  await seed(page, { cards });
  await page.evaluate(() => {
    window.__homeCalls = 0;
    const real = home;
    window.home = async (...a) => {
      window.__homeCalls++;
      return real(...a);
    };
  });
  await page.evaluate(() => openSettings());
  await page.waitForTimeout(300);
  await page.evaluate(() => closeSettings());
  await page.waitForTimeout(400);
  assert.equal(await page.evaluate(() => __homeCalls), 0);

  await page.evaluate(() => openSettings());
  await page.waitForTimeout(300);
  await page.click("#sgp"); // daily goal +
  await page.evaluate(() => closeSettings());
  await page.waitForTimeout(400);
  assert.equal(await page.evaluate(() => __homeCalls), 1, "a change redraws once");
  assert.equal(await page.evaluate(() => document.documentElement.classList.contains("calm")), false);
  assert.deepEqual(errors, []);
});

test("tone colours and zhuyin: pinyin gets per-tone classes; zhuyin mode spells it in bopomofo", async () => {
  const { page, errors } = await openApp(app);
  await seed(page, { cards, local: { si: "0", tc: "p", py: "z" } });
  await startSession(page, "e");
  const rt = await page.evaluate(() => [...document.querySelectorAll("#qp rt")].map((r) => [r.className, r.textContent]));
  assert.ok(rt.length > 0, "pinyin over the hanzi");
  assert.ok(rt.every(([c]) => /\btn[1-5]\b/.test(c)), "every syllable has a tone class");
  assert.ok(rt.every(([, t]) => /[ㄅ-ㄯ]/.test(t)), "zhuyin shown");
  assert.equal(await page.evaluate(() => document.documentElement.dataset.tc), "p");
  assert.deepEqual(errors, []);
});

test("a backup file saves, and restores on another device", async () => {
  const progress = { m: { h: Object.fromEntries([...Array(12).keys()].map((i) => [i, { b: 2, d: 9e12, s: 2, r: 2, w: 0, t: 1_796_300_000_000 + i }])) } };
  const a = await openApp(app);
  await seed(a.page, { cards, prog: progress });
  await a.page.evaluate(() => openSettings());
  const [download] = await Promise.all([a.page.waitForEvent("download"), a.page.click("#exp")]);
  assert.match(download.suggestedFilename(), /^LearnTW backup \d{4}-\d{2}-\d{2}\.json$/);
  const path = await download.path();
  const saved = JSON.parse(await readFile(path, "utf8"));
  assert.equal(saved.decks.length, 1);
  assert.match(await a.page.innerText("#bks"), /12 words studied/);

  const b = await openApp(app);
  await seed(b.page, { cards });
  await b.page.evaluate(() => openSettings());
  await b.page.setInputFiles("#imf", path);
  await b.page.waitForTimeout(400);
  assert.match(await b.page.innerText("#dlgb"), /1 book, 12 words studied/);
  await b.page.click("#dlgo");
  await b.page.waitForTimeout(600);
  assert.match(await b.page.innerText("#bks"), /Restored: 12 words updated/);
  assert.equal(await b.page.evaluate(() => dbGet("prog", "d1").then((p) => Object.keys(p.m.h).length)), 12);

  await b.page.setInputFiles("#imf", { name: "notes.json", mimeType: "application/json", buffer: Buffer.from('{"hello":1}') });
  await b.page.waitForTimeout(300);
  assert.match(await b.page.innerText("#bks"), /isn’t a LearnTW backup/);
  assert.deepEqual([...a.errors, ...b.errors], []);
});
