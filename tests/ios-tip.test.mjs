/* The iPhone tip: Safari can delete a site's data after about 7 days without a visit, unless it was added to the Home
   Screen. Acceptance checks:
   - On an iPhone, in the browser (not added to the Home Screen), with a book on the device, the home screen shows a
     tip that says to add Zhàntái to the Home Screen (Share, then Add to Home Screen).
   - It shows once: after closing it, or just after a reload, it doesn't come back.
   - It never shows when the app was opened from the Home Screen, on Android or on a computer, or before any book is
     on the device (nothing to lose yet).
   - It waits while the "Updated to …" note is showing, so the two never stack up.
   - With accounts on and not signed in, it also offers Sign in, which opens Settings at the account. Signed in, or
     with accounts off, there is no Sign in. */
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

/* seenV: no "Updated to …" note, so the tip is free to show */
const LOCAL = { si: "0", aa: "0", rb: "0", seenV: "v999.0.0" };
const shown = (page) => page.evaluate(() => !$("iot").classList.contains("hid"));
/* the tip is decided after start-up's What's new check: give it a moment */
const settle = (page) => page.waitForTimeout(400);
/* seed() puts the book in while the first page is still starting (slower in WebKit), so that page may already have
   used the tip up: start again as a device that hasn't seen it */
async function seedFresh(page, opts) {
  await seed(page, opts);
  /* and the first page may have marked the Updated note seen: set the test's settings again */
  await page.evaluate((local) => {
    localStorage.removeItem("iosTip");
    for (const k in local) {
      localStorage.setItem(k, local[k]);
    }
  }, opts.local);
  await page.reload();
  await page.waitForFunction(() => typeof home === "function");
}

test("iPhone in the browser: the tip says to add Zhàntái to the Home Screen, and shows only once", async () => {
  const { page, context, errors } = await openApp(app, { device: "iphone" });
  await seedFresh(page, { cards, local: LOCAL });
  await settle(page);
  assert.equal(await shown(page), true, "the tip is on the home screen");
  const text = await page.innerText("#iot");
  assert.match(text, /Add to Home Screen/);
  assert.match(text, /Share/);
  /* Chrome and Firefox on an iPhone add to the Home Screen the same way: the tip names no one browser (v1.9.0 said Safari) */
  assert.doesNotMatch(text, /Safari/);
  assert.equal(await page.isVisible("#iotin"), false, "accounts are off: no Sign in");
  await page.click("#iotx");
  assert.equal(await shown(page), false, "closed");
  await page.reload();
  await page.waitForFunction(() => typeof home === "function");
  await settle(page);
  assert.equal(await shown(page), false, "not back after closing");
  assert.deepEqual(errors, []);
  await context.close();
});

test("the tip shows once even when it wasn't closed", async () => {
  const { page, context, errors } = await openApp(app, { device: "iphone" });
  await seedFresh(page, { cards, local: LOCAL });
  await settle(page);
  assert.equal(await shown(page), true);
  await page.reload();
  await page.waitForFunction(() => typeof home === "function");
  await settle(page);
  assert.equal(await shown(page), false);
  assert.deepEqual(errors, []);
  await context.close();
});

test("opened from the Home Screen: no tip", async () => {
  const { page, context, errors } = await openApp(app, { device: "iphone", init: () => Object.defineProperty(navigator, "standalone", { get: () => true }) });
  await seedFresh(page, { cards, local: LOCAL });
  await settle(page);
  assert.equal(await shown(page), false);
  assert.deepEqual(errors, []);
  await context.close();
});

for (const device of ["android", "desktop"]) {
  test(`${device}: no tip`, async () => {
    const { page, context, errors } = await openApp(app, { device });
    await seedFresh(page, { cards, local: LOCAL });
    await settle(page);
    assert.equal(await shown(page), false);
    assert.deepEqual(errors, []);
    await context.close();
  });
}

test("no book on the device yet: no tip, and it can still show later", async () => {
  const { page, context, errors } = await openApp(app, { device: "iphone" });
  await settle(page);
  assert.equal(await shown(page), false);
  assert.equal(await page.evaluate(() => localStorage.getItem("iosTip")), null, "not used up");
  assert.deepEqual(errors, []);
  await context.close();
});

test("the tip waits while the Updated note is showing", async () => {
  const { page, context, errors } = await openApp(app, { device: "iphone" });
  /* an older version ran here: the Updated note shows */
  await seedFresh(page, { cards, local: { ...LOCAL, seenV: "v1.0.0" } });
  await settle(page);
  assert.equal(await page.evaluate(() => !$("wn").classList.contains("hid")), true, "the Updated note shows");
  assert.equal(await shown(page), false, "the tip waits");
  await page.reload();
  await page.waitForFunction(() => typeof home === "function");
  await settle(page);
  assert.equal(await shown(page), true, "next start, the tip");
  assert.deepEqual(errors, []);
  await context.close();
});

test("accounts on, not signed in: Sign in opens Settings at the account", async () => {
  const { page, context, errors } = await openApp(app, { device: "iphone", cloud: { api: "http://127.0.0.1:9/", googleClientId: "test.apps.googleusercontent.com" } });
  await seedFresh(page, { cards, local: LOCAL });
  await settle(page);
  assert.equal(await shown(page), true);
  assert.equal(await page.isVisible("#iotin"), true, "Sign in is offered");
  await page.click("#iotin");
  await page.waitForFunction(() => !$("set").classList.contains("hid"));
  assert.equal(await shown(page), false, "the tip is closed");
  assert.equal(await page.isVisible("#acct"), true, "the account section is there");
  assert.deepEqual(errors, []);
  await context.close();
});

test("signed in: the tip has no Sign in", async () => {
  const { page, context, errors } = await openApp(app, { device: "iphone", cloud: { api: "http://127.0.0.1:9/", googleClientId: "test.apps.googleusercontent.com" } });
  await seedFresh(page, { cards, local: { ...LOCAL, clTok: "t", clUser: JSON.stringify({ name: "A", email: "a@example.com" }) } });
  await settle(page);
  assert.equal(await shown(page), true);
  assert.equal(await page.isVisible("#iotin"), false);
  assert.deepEqual(errors, []);
  await context.close();
});
