/* Accounts: two devices of one person sync with each other; a second person never sees or changes their data.
   Runs the real Worker code locally (tests/helpers/api.mjs). */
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

const T0 = 1_796_300_000_000;
const R = (t, s) => ({ b: 1, d: t + 86400000, s, r: s, w: 0, t });
async function device(sub, prog, logs, stamps) {
  const o = await openApp(app, { cloud: { api: api.url, googleClientId: api.clientId } });
  await seed(o.page, { cards, prog, logs, local: { stamps: JSON.stringify(stamps || {}) } });
  const token = await api.googleToken(sub);
  await o.page.evaluate((c) => onGoogle({ credential: c }), token);
  return o;
}
const card = (page, i, mode = "h") => page.evaluate(([i, m]) => dbGet("prog", "d1").then((p) => ((p.m || {})[m] || {})[i] || null), [i, mode]);
const day = (page, id) => page.evaluate((id) => dbGet("log", id).then((l) => (l ? [l.n, l.ok] : null)), id);
const sync = (page) => page.evaluate(() => cloudSync());

test("two devices, one account: newest answer wins, daily counts add up, nothing is pushed twice", async () => {
  const today = new Date().toLocaleDateString("en-CA");
  const A = await device("me", { m: { h: { 0: R(T0 + 1000, 3), 1: R(T0 + 5000, 2) } }, u: { 0: { t: "A's note", at: T0 } } }, [{ id: today, n: 10, ok: 8 }, { id: "2026-11-30", n: 7, ok: 7 }], { first: "2026-12-02" });
  const B = await device("me", { m: { h: { 0: R(T0 + 9000, 5), 2: R(T0 + 2000, 1) }, e: { 3: R(T0 + 3000, 1) } } }, [{ id: today, n: 5, ok: 4 }, { id: "2026-11-30", n: 7, ok: 7 }], { first: "2026-12-01" });
  const C = await device("someone-else", { m: { h: { 0: R(T0 + 99999, 9) } } }, [{ id: today, n: 3, ok: 3 }]);
  await sync(A.page);

  assert.equal((await card(A.page, 0)).t, T0 + 9000, "A takes B's newer answer");
  assert.equal((await card(B.page, 0)).t, T0 + 9000);
  assert.ok(await card(B.page, 1), "B gets the card only A had");
  assert.ok(await card(A.page, 2), "A gets the card only B had");
  assert.ok(await card(A.page, 3, "e"), "other quiz modes too");
  assert.equal((await card(C.page, 0)).t, T0 + 99999, "the other person is untouched");
  assert.equal(await card(C.page, 1), null, "and sees nothing of theirs");

  assert.deepEqual(await day(A.page, today), [15, 12], "today: 10 + 5 answers");
  assert.deepEqual(await day(B.page, today), [15, 12]);
  assert.deepEqual(await day(A.page, "2026-11-30"), [7, 7], "copied history isn't counted twice");
  assert.deepEqual(await day(B.page, "2026-11-30"), [7, 7]);
  assert.equal(await B.page.evaluate(() => JSON.stringify(stampsGot())), '{"first":"2026-12-01"}', "earliest stamp date wins");
  const note = await B.page.evaluate(() => dbGet("prog", "d1").then((p) => p.u && p.u[0] && p.u[0].t));
  assert.equal(note, "A's note");

  assert.deepEqual(await sync(A.page), { pushed: 0, pulled: 0 }, "syncing again sends nothing");
  assert.deepEqual(await sync(B.page), { pushed: 0, pulled: 0 });
  assert.deepEqual([...A.errors, ...B.errors, ...C.errors], []);
});

test("signing out keeps progress on the device", async () => {
  const A = await device("leaver", { m: { h: { 0: R(T0, 1) } } }, []);
  await A.page.evaluate(() => {
    clForget();
    paintAcct();
  });
  assert.equal(await A.page.evaluate(() => clSignedIn()), false);
  assert.ok(await card(A.page, 0));
});
