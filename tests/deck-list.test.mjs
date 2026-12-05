/* The list of books to install. In v1.7.1 it vanished whenever GitHub's API said 403 (60 requests an hour for each
   network address, shared by everyone on a phone network or campus). The app now reads decks/index.json from the site
   first, and keeps the last list that worked. openApp() cuts off api.github.com, so these tests see GitHub refusing. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { serveApp, openApp, closeBrowser, fixture, seed, ROOT } from "./helpers/app.mjs";
import { deckIndex } from "../scripts/deck-index.mjs";

let app, cards;
before(async () => {
  app = await serveApp();
  cards = await fixture("cards.json");
});
after(async () => {
  await closeBrowser();
  await app.close();
});

const BOOKS = ["ACICC Book 2", "ACICC Book 3", "ACICC Book 4", "ACICC Book 5", "ACICC Book 6"];
const RATE_LIMIT = { status: 403, contentType: "application/json", body: '{"message":"API rate limit exceeded"}', headers: { "Access-Control-Allow-Origin": "*" } };

/** the names in the "Also in your GitHub repo" list on the home screen, or null while it is hidden */
async function listed(page) {
  await page.evaluate(async () => {
    ghList = null;
    await ghNewDecks();
  });
  if (await page.locator("#ghnew").evaluate((e) => e.classList.contains("hid"))) {
    return null;
  }
  return page.locator("#ghnew .gh-row b").allTextContents();
}

test("decks/index.json lists every book in decks/ (run npm run deck-index after changing one)", async () => {
  assert.equal(await readFile(join(ROOT, "decks", "index.json"), "utf8"), await deckIndex());
});

test("the books not on this device are listed while GitHub's API refuses (rate limit)", async () => {
  const { page, context, errors } = await openApp(app);
  let api = 0;
  await context.route("https://api.github.com/**", (route) => {
    api++;
    return route.fulfill(RATE_LIMIT);
  });
  await seed(page, { cards });
  const names = await listed(page);
  assert.ok(names, "the list is shown");
  for (const b of BOOKS) {
    assert.ok(names.includes(b), b + " is listed");
  }
  assert.equal(api, 0, "GitHub's API isn't needed when the site has the list");
  assert.equal(await page.locator("#ghnew .gh-row .due").first().textContent().then((t) => /MB/.test(t)), true, "sizes come from the index");
  assert.deepEqual(errors, []);
  await context.close();
});

test("with no index and GitHub refusing, the last list that worked is shown; with neither, the list stays hidden", async () => {
  const { page, context, errors } = await openApp(app);
  await seed(page, { cards });
  assert.ok(await listed(page), "first visit: the list loads and is saved");

  await context.route("**/decks/index.json", (route) => route.fulfill({ status: 404, body: "" }));
  const names = await listed(page);
  assert.ok(names, "the saved list is shown");
  for (const b of BOOKS) {
    assert.ok(names.includes(b), b + " is still listed");
  }

  await page.evaluate(() => localStorage.removeItem("ghDecks"));
  assert.equal(await listed(page), null, "nothing saved and nothing reachable: hidden, no error");
  assert.deepEqual(errors, []);
  await context.close();
});

test("a book installed without the example's pinyin and English is offered as an update", async () => {
  const { page, context, errors } = await openApp(app);
  /* audio present, so it isn't the "Add audio" offer */
  const old = cards.map((c) => ({ ...c, a: "x.mp3", xp: "", xe: "" }));
  await seed(page, { cards: old });
  await listed(page);
  const row = page.locator('#ghnew .gh-row[data-n="ACICC_Book1.apkg"]');
  assert.equal(await row.locator("button span").textContent(), "Update");
  assert.match(await row.locator(".due").textContent(), /pinyin and English to example sentences/);

  await seed(page, { cards: cards.map((c) => ({ ...c, a: "x.mp3" })) });
  await listed(page);
  assert.equal(await row.count(), 0, "a book with them isn't offered");
  assert.deepEqual(errors, []);
  await context.close();
});
