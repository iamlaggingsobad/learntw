/* The app's storage (IndexedDB): a future version that adds a store must open without losing anything. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { serveApp, openApp, closeBrowser, fixture, seed } from "./helpers/app.mjs";

let app, cards;
before(async () => {
  app = await serveApp();
  cards = (await fixture("cards.json")).slice(0, 4);
});
after(async () => {
  await closeBrowser();
  await app.close();
});

test("upgrading the storage to a new version keeps the existing stores and their data", async () => {
  const { page, context, errors } = await openApp(app);
  await seed(page, { cards, logs: [{ id: "2026-12-01", n: 5, ok: 4 }] });
  /* the next version of db.js: one version up, with one more store */
  const src = await (await fetch(app.url + "js/db.js")).text();
  assert.match(src, /const DB_VERSION = 1;/);
  const next = src.replace("const DB_VERSION = 1;", "const DB_VERSION = 2;").replace('const STORES = ["decks", "media", "prog", "log"];', 'const STORES = ["decks", "media", "prog", "log", "extra"];');
  await context.route("**/js/db.js", (route) => route.fulfill({ contentType: "text/javascript", body: next }));
  await page.reload();
  await page.waitForFunction(() => typeof home === "function");
  const got = await page.evaluate(async () => {
    const d = await dbp;
    return { version: d.version, stores: [...d.objectStoreNames].sort(), deck: (await dbGet("decks", "d1"))?.cards.length, day: await dbGet("log", "2026-12-01") };
  });
  assert.equal(got.version, 2);
  assert.deepEqual(got.stores, ["decks", "extra", "log", "media", "prog"]);
  assert.equal(got.deck, cards.length);
  assert.equal(got.day.n, 5);
  assert.deepEqual(errors, []);
});
