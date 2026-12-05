/* The move to Cloudflare (v1.10.0). A browser keeps books and progress for each address separately, so the new
   address starts empty. Acceptance checks:
   - At the old address (iamlaggingsobad.github.io/learntw/), the home screen says LearnTW has moved, with a link to
     the new address that opens in a new tab.
   - Not signed in, with a book on the device: it says progress stays in this browser, offers Save a backup (which
     saves the same backup file as Settings), and says to tap Restore in Settings at the new address.
   - Signed in: it says to sign in at the new address instead, with no backup button.
   - Nothing on the device yet: only the new address, no backup steps.
   - Closing it hides it until the next start, then it is back.
   - On an iPhone at the old address, the Home Screen tip stays away (the old address will close) and the note says
     to add the new address to the Home Screen.
   - At the new address, and anywhere else, there is no note.
   - At the new address, a book the site keeps in parts (Cloudflare refuses files over 25 MiB) downloads as one file,
     with progress counted across the parts, and without GitHub. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { serveApp, openApp, closeBrowser, fixture, seed } from "./helpers/app.mjs";

const OLD = "https://iamlaggingsobad.github.io/learntw/";
const NEW = "https://learntw.iamlaggingsobad.workers.dev/";
/* no What's new note or other first-run notes */
const LOCAL = { si: "0", aa: "0", rb: "0", seenV: "v999.0.0" };

let app, cards;
before(async () => {
  app = await serveApp();
  cards = await fixture("cards.json");
});
after(async () => {
  await closeBrowser();
  await app.close();
});

const shown = (page, id) => page.evaluate((id) => !$(id).classList.contains("hid"), id);
/* the note is decided after start-up: give it a moment */
const settle = (page) => page.waitForTimeout(400);

test("old address, not signed in: the note gives the new address and saves a backup to take along", async () => {
  const { page, context, errors } = await openApp(app, { at: OLD });
  await seed(page, { cards, local: LOCAL });
  await settle(page);
  assert.equal(await shown(page, "mv"), true, "the note is on the home screen");
  const text = await page.innerText("#mv");
  assert.match(text, /LearnTW has moved/);
  assert.match(text, /learntw\.iamlaggingsobad\.workers\.dev/);
  assert.match(text, /Restore/, "says how to bring the backup back");
  assert.equal(await page.isVisible("#mvin"), false, "no signed-in line");
  const go = page.locator("#mvgo");
  assert.equal(await go.getAttribute("href"), NEW);
  assert.equal(await go.getAttribute("target"), "_blank");

  const [download] = await Promise.all([page.waitForEvent("download"), page.click("#mvsave")]);
  /* WebKit on Linux turns the spaces of a download's name into underscores */
  assert.match(download.suggestedFilename(), /^LearnTW[ _]backup[ _]\d{4}-\d{2}-\d{2}\.json$/);

  await page.click("#mvx");
  assert.equal(await shown(page, "mv"), false, "closed for now");
  await page.waitForLoadState("networkidle");
  await page.reload();
  await page.waitForFunction(() => typeof home === "function");
  await settle(page);
  assert.equal(await shown(page, "mv"), true, "back on the next start");
  assert.deepEqual(errors, []);
  await context.close();
});

test("old address, signed in: the note says to sign in at the new address, with no backup button", async () => {
  /* accounts on, with a token: signed in as far as the app knows (the API itself isn't reachable here) */
  const { page, context } = await openApp(app, { at: OLD, cloud: { api: "https://api.invalid", googleClientId: "x.apps.googleusercontent.com" } });
  await seed(page, { cards, local: { ...LOCAL, clTok: "t" } });
  await settle(page);
  assert.equal(await shown(page, "mv"), true);
  assert.match(await page.innerText("#mvin"), /sign in there/);
  assert.equal(await page.isVisible("#mvsave"), false, "no backup needed");
  assert.equal(await page.isVisible("#mvout"), false);
  await context.close();
});

test("old address, nothing on the device yet: only the new address", async () => {
  const { page, context, errors } = await openApp(app, { at: OLD });
  await page.evaluate((local) => {
    for (const k in local) {
      localStorage.setItem(k, local[k]);
    }
  }, LOCAL);
  /* WebKit reports a download cut short by the reload (the list of books) as an error: let it finish first */
  await page.waitForLoadState("networkidle");
  await page.reload();
  await page.waitForFunction(() => typeof home === "function");
  await settle(page);
  assert.equal(await shown(page, "mv"), true);
  assert.equal(await page.isVisible("#mvsave"), false);
  assert.equal(await page.isVisible("#mvout"), false);
  assert.equal(await page.isVisible("#mvin"), false);
  assert.deepEqual(errors, []);
  await context.close();
});

test("iPhone at the old address: no Home Screen tip for it; the note says to add the new address instead", async () => {
  const { page, context, errors } = await openApp(app, { at: OLD, device: "iphone" });
  await seed(page, { cards, local: LOCAL });
  await page.evaluate(() => localStorage.removeItem("iosTip"));
  await page.waitForLoadState("networkidle");
  await page.reload();
  await page.waitForFunction(() => typeof home === "function");
  await settle(page);
  assert.equal(await shown(page, "mv"), true);
  assert.equal(await shown(page, "iot"), false, "no tip to add the old address");
  assert.match(await page.innerText("#mvios"), /Home Screen/);
  assert.deepEqual(errors, []);
  await context.close();
});

test("the new address and the test server show no note", async () => {
  for (const at of [NEW, null]) {
    const { page, context, errors } = await openApp(app, { at });
    await seed(page, { cards, local: LOCAL });
    await settle(page);
    assert.equal(await shown(page, "mv"), false, "no note at " + (at || "the test server"));
    assert.deepEqual(errors, []);
    await context.close();
  }
});

test("at the new address, a book kept in parts downloads as one file, without GitHub", async () => {
  const name = "ACICC_Book9.apkg";
  const part = (i) => Buffer.from(Array.from({ length: i === 3 ? 4 : 10 }, (_, j) => i * 10 + j));
  let github = 0;
  const fake = (route, u) => {
    if (u.startsWith("https://api.github.com/")) {
      github++;
      route.abort();
      return true;
    }
    if (u.startsWith(NEW + "decks/index.json")) {
      route.fulfill({ contentType: "application/json", body: JSON.stringify([{ name, size: 24, parts: 3 }]) });
      return true;
    }
    const m = /decks\/ACICC_Book9\.apkg\.(\d)$/.exec(u);
    if (m) {
      route.fulfill({ contentType: "application/octet-stream", body: part(+m[1]) });
      return true;
    }
    return false;
  };
  const { page, context, errors } = await openApp(app, { at: NEW, fake });
  const got = await page.evaluate(async (n) => {
    const seen = [];
    const buf = await fetchDeck(n, (a, t) => seen.push([a, t]));
    return { bytes: [...new Uint8Array(buf)], last: seen[seen.length - 1] };
  }, name);
  assert.deepEqual(got.bytes, [...Buffer.concat([part(1), part(2), part(3)])]);
  assert.deepEqual(got.last, [24, 24], "progress counts across the parts, up to the whole size");
  assert.equal(github, 0, "GitHub isn't needed");
  assert.deepEqual(errors, []);
  await context.close();
});
