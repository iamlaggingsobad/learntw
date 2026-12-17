/* The move to Cloudflare Pages (2026-12): learntw.iamlaggingsobad.workers.dev → zhantai-app.pages.dev. A browser keeps
   books and progress for each address separately, so the new address starts empty. Acceptance checks:
   - At the old address, the home screen says Zhàntái has moved, with a link to the new address in a new tab.
   - Not signed in, with a book on the device: progress is only in this browser; Make a sync code opens Settings'
     sync page, to enter the code at the new address.
   - Signed in: sign in the same way at the new address; no sync code button.
   - Nothing on the device yet: only the new address.
   - Closing it hides it until the next start.
   - The old Next address points to the new Next address.
   - At the new address there is no note. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { serveApp, openApp, closeBrowser, fixture, seed } from "./helpers/app.mjs";

const OLD = "https://learntw.iamlaggingsobad.workers.dev/";
const NEW = "https://zhantai-app.pages.dev/";
const CLOUD = { api: "https://api.invalid", googleClientId: "x.apps.googleusercontent.com" };
/* no What's new note or other first-run notes */
const LOCAL = { si: "0", aa: "0", rb: "0", ob: "1", seenV: "v999.0.0" };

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

test("old address, not signed in: the note gives the new address and a sync code to take progress along", async () => {
  const { page, context, errors } = await openApp(app, { at: OLD, cloud: CLOUD });
  await seed(page, { cards, local: LOCAL });
  await settle(page);
  assert.equal(await shown(page, "mv"), true, "the note is on the home screen");
  const text = await page.innerText("#mv");
  assert.match(text, /has moved/);
  assert.match(text, /zhantai-app\.pages\.dev/);
  assert.equal(await page.isVisible("#mvin"), false, "no signed-in line");
  assert.equal(await page.isVisible("#mvout"), true);
  const go = page.locator("#mvgo");
  assert.equal(await go.getAttribute("href"), NEW);
  assert.equal(await go.getAttribute("target"), "_blank");
  assert.equal(await page.isVisible("#mvcode"), true);

  await page.click("#mvx");
  assert.equal(await shown(page, "mv"), false, "closed for now");
  await page.reload();
  await page.waitForFunction(() => typeof home === "function");
  await settle(page);
  assert.equal(await shown(page, "mv"), true, "back on the next start");
  assert.deepEqual(errors, []);
  await context.close();
});

test("old address, signed in: sign in the same way at the new address, no sync code button", async () => {
  const { page, context } = await openApp(app, { at: OLD, cloud: CLOUD });
  await seed(page, { cards, local: { ...LOCAL, clTok: "t" } });
  await settle(page);
  assert.equal(await shown(page, "mv"), true);
  assert.match(await page.innerText("#mvin"), /sign in the same way/);
  assert.equal(await page.isVisible("#mvcode"), false);
  assert.equal(await page.isVisible("#mvout"), false);
  await context.close();
});

test("old Next address: points to the new Next address", async () => {
  const { page, context } = await openApp(app, { at: "https://next-learntw.iamlaggingsobad.workers.dev/" });
  await seed(page, { cards, local: LOCAL });
  await settle(page);
  assert.equal(await shown(page, "mv"), true);
  assert.equal(await page.locator("#mvgo").getAttribute("href"), "https://next.zhantai-app.pages.dev/");
  await context.close();
});

test("new address: no note", async () => {
  const { page, context, errors } = await openApp(app, { at: NEW });
  await seed(page, { cards, local: LOCAL });
  await settle(page);
  assert.equal(await shown(page, "mv"), false);
  assert.deepEqual(errors, []);
  await context.close();
});
