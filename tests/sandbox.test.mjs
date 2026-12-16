/* The sandbox (testing panel, src/sandbox.ts): presets, a seed code that rebuilds the same state, the fake date, the
   sync guard (test data never reaches the account), and it staying hidden where it must (live, Next without the
   owner's unlock). */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { serveApp, openApp, closeBrowser, fixture, seed } from "./helpers/app.mjs";
import { startApi } from "./helpers/api.mjs";

let app, api, cards;
before(async () => {
  app = await serveApp();
  api = await startApi(app.url);
  cards = await fixture("cards.json");
});
after(async () => {
  await closeBrowser();
  await api.close();
  await app.close();
});

const state = (page) => page.evaluate(async () => {
  const p = await dbGet("prog", "d1");
  return { learned: p ? learnedSet(p).size : 0, streak: streak(await logs()), due: p ? stats((await dbAll("decks"))[0], p, "h").due : 0 };
});
/* taps a panel button, says yes, and waits for the reload to open the panel again */
async function act(page, sel, ask = false) {
  await page.evaluate(() => (window.__old = 1));
  await page.click("#sbx " + sel);
  if (ask) {
    await page.click("#dlgo");
  }
  await page.waitForFunction(() => !window.__old && typeof home === "function" && document.querySelector("#sbx #sbxst"));
  await page.waitForTimeout(300);
}
async function openPanel(page) {
  await page.evaluate(() => sbxOpen());
  await page.waitForSelector("#sbx #sbxst");
}

test("presets make a state, its seed code rebuilds it after a reset, and the date can run ahead", async () => {
  const { page, errors } = await openApp(app);
  await seed(page, { cards, local: { sbxT: "1" } });
  assert.ok(await page.$("#setsbx"), "the way in sits under Help and about");
  await openPanel(page);
  await act(page, "[data-p=mid]", true);
  const mid = await state(page);
  assert.equal(mid.streak, 5);
  assert.ok(mid.learned > 0 && mid.learned < cards.length, "half way along the line: " + mid.learned);
  assert.ok(mid.due > 0, "some reviews due");
  assert.ok(await page.$("#sbxpill"), "a pill says the sandbox is on");

  await page.click("#sbx [data-a=copy]");
  await page.waitForFunction(() => document.querySelector("#sbxcode").value.startsWith("LTW1."));
  const code = await page.inputValue("#sbxcode");

  await act(page, "[data-p=newu]");
  assert.deepEqual(await state(page), { learned: 0, streak: 0, due: 0 }, "a new user has nothing");

  await page.fill("#sbxcode", code);
  await act(page, "[data-a=load]");
  assert.deepEqual(await state(page), mid, "the seed brings the same state back");

  const before = await page.evaluate(() => Date.now());
  await act(page, "[data-t='7']");
  const ahead = (await page.evaluate(() => Date.now())) - before;
  assert.ok(ahead > 6.9 * 864e5 && ahead < 7.1 * 864e5, "a week ahead: " + ahead);
  assert.equal((await state(page)).streak, 0, "a week off breaks the streak");
  assert.match(await page.textContent("#sbxpill"), /\+7d/);
  assert.deepEqual(errors, []);
});

test("hidden in other tests, on the live site, and on Next without the owner's unlock link", async () => {
  const plain = await openApp(app);
  await seed(plain.page, { cards });
  assert.equal(await plain.page.$("#setsbx"), null, "Playwright runs don't see it unless asked");

  const live = await openApp(app, { at: "https://learntw.iamlaggingsobad.workers.dev/" });
  await seed(live.page, { cards, local: { sbxT: "1", sbxOn: "1", sbxDt: String(7 * 864e5) } });
  assert.equal(await live.page.$("#setsbx"), null, "never on live");
  assert.equal(await live.page.evaluate(() => sbxOn()), false, "nor its pause");
  assert.ok(Math.abs((await live.page.evaluate(() => Date.now())) - Date.now()) < 6e4, "nor its fake date");

  const next = await openApp(app, { at: "https://next-learntw.iamlaggingsobad.workers.dev/" });
  await seed(next.page, { cards, local: { sbxT: "1", sbxKey: "e30.AAAA" } });
  assert.equal(await next.page.$("#setsbx"), null, "Next: a forged key opens nothing");
  assert.equal(await next.page.evaluate(() => localStorage.getItem("sbxKey")), null, "and is dropped");
  const forged = "eyJoIjoibmV4dC1sZWFybnR3LmlhbWxhZ2dpbmdzb2JhZC53b3JrZXJzLmRldiIsImV4cCI6OTk5OTk5OTk5OTk5OX0." + "A".repeat(86);
  await next.page.goto("https://next-learntw.iamlaggingsobad.workers.dev/?n=1#sbx=" + forged);
  await next.page.waitForFunction(() => typeof home === "function");
  await next.page.waitForTimeout(500);
  assert.equal(await next.page.$("#setsbx"), null, "a link with a made-up signature opens nothing");
  assert.equal(await next.page.evaluate(() => location.hash), "", "the link's token leaves the address bar");
  assert.equal(await next.page.evaluate(() => sbxTokenOk(null)), false);
  assert.deepEqual([...plain.errors, ...live.errors, ...next.errors], []);
});

test("sync guard: the sandbox signs out, sends nothing, and leaving brings the account's progress back", async () => {
  const { page, errors } = await openApp(app, { cloud: { api: api.url, googleClientId: api.clientId } });
  const T = Date.now() - 864e5;
  await seed(page, { cards, prog: { m: { h: { 0: { b: 3, d: T + 3 * 864e5, s: 3, r: 3, w: 0, t: T } } } }, local: { sbxT: "1" } });
  await page.evaluate((c) => onGoogle({ credential: c }), await api.googleToken("me"));
  assert.equal((await state(page)).learned, 1);

  await openPanel(page);
  await act(page, "[data-p=done]", true);
  assert.equal((await state(page)).learned, cards.length, "the whole line, on this device only");
  assert.equal(await page.evaluate(() => clSignedIn()), false, "signed out while testing");
  assert.ok(await page.evaluate(() => JSON.parse(localStorage.getItem("sbxAcct")).clTok), "the session waits aside");
  await assert.rejects(page.evaluate(() => api("GET", "/sync/pull?device=x&since=0")), /paused in the sandbox/);

  /* another device on the account sees none of the test data */
  const other = await openApp(app, { cloud: { api: api.url, googleClientId: api.clientId } });
  await seed(other.page, { cards });
  await other.page.evaluate((c) => onGoogle({ credential: c }), await api.googleToken("me"));
  assert.equal((await state(other.page)).learned, 1, "the account still holds only the real progress");

  await page.click("#sbx [data-a=leave]");
  await page.evaluate(() => (window.__old = 1));
  await page.click("#dlgo");
  await page.waitForFunction(() => !window.__old && typeof appReady !== "undefined" && appReady);
  await page.waitForFunction(() => clSignedIn() && localStorage.getItem("clLast"));
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => localStorage.getItem("sbxOn")), null);
  assert.equal((await state(page)).learned, 1, "the real progress is back from the account");
  assert.deepEqual([...errors, ...other.errors], []);
});
