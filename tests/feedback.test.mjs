/* Settings › Send feedback (js/feedback.js → POST /feedback): what is sent, the screenshot, and the offline queue.
   Runs the real Worker locally (tests/helpers/api.mjs). */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { serveApp, openApp, closeBrowser, ROOT, sleep } from "./helpers/app.mjs";
import { startApi } from "./helpers/api.mjs";

let app, api;
before(async () => {
  app = await serveApp();
  api = await startApi(app.url);
});
after(async () => {
  await closeBrowser();
  await api.close();
  await app.close();
});

const open = () => openApp(app, { cloud: { api: api.url, googleClientId: "" } });
const rows = () => api.rows("feedback");

async function openForm(page) {
  await page.evaluate(() => openSettings());
  await page.click('#sp-main [data-go="fb"]');
  await page.locator("#fbm").waitFor();
}

test("feedback: the message, its kind, a screenshot and the app details shown before sending reach the admin", async () => {
  api.exec("DELETE FROM feedback");
  const { page, context } = await open();
  await openForm(page);
  assert.ok(await page.getByText("Send feedback", { exact: true }).first().isVisible());
  await page.check('input[name="fbk"][value="idea"]', { force: true });
  await page.fill("#fbm", "A dark Trip map, please");
  await page.setInputFiles("#fbfile", join(ROOT, "icons", "icon-192.png"));
  await page.locator("#fbshot:not(.hid)").waitFor();
  await page.click(".fb-dt summary");
  const shown = await page.locator("#fbdp").textContent();
  assert.match(shown, /^Zhàntái v\d+\.\d+\.\d+/);
  assert.match(shown, /Recent errors: none/);
  await page.click("#fbgo");
  await page.getByText("Thank you! Your feedback was sent.").waitFor();
  const [r] = rows();
  assert.equal(r.kind, "idea");
  assert.equal(r.message, "A dark Trip map, please");
  assert.equal(r.channel, "dev");
  assert.match(r.image, /^data:image\/jpeg;base64,/);
  assert.equal(r.details, shown, "exactly what the form showed");
  assert.equal(await page.inputValue("#fbm"), "", "the form is cleared");
  await context.close();
});

test("feedback: empty is refused in the form; app details can be left out", async () => {
  api.exec("DELETE FROM feedback");
  const { page, context } = await open();
  await openForm(page);
  await page.click("#fbgo");
  await page.getByText("Write a few words first.").waitFor();
  await page.fill("#fbm", "Stamp didn't show");
  await page.uncheck("#fbd", { force: true });
  await page.click("#fbgo");
  await page.getByText("Thank you! Your feedback was sent.").waitFor();
  const r = rows();
  assert.equal(r.length, 1);
  assert.equal(r[0].kind, "bug");
  assert.equal(r[0].details, "");
  await context.close();
});

test("feedback: offline it waits on the device and goes out once the app is online again", async () => {
  api.exec("DELETE FROM feedback");
  /* the test's routing can answer for the network while WebKit is "offline", leaving the request hanging: refuse it */
  let down = false;
  const { page, context } = await openApp(app, {
    cloud: { api: api.url, googleClientId: "" },
    fake: async (route, u) => {
      if (down && u.startsWith(api.url)) {
        await route.abort();
        return true;
      }
      return false;
    },
  });
  await openForm(page);
  down = true;
  await context.setOffline(true);
  await page.fill("#fbm", "Sent from the train");
  await page.click("#fbgo");
  await page.getByText("Saved. It will be sent when you’re back online.").waitFor();
  assert.equal(rows().length, 0);
  assert.equal(await page.evaluate(() => fbQueue().length), 1);
  down = false;
  await context.setOffline(false);
  await page.evaluate(() => fbFlush());
  for (let i = 0; i < 20 && !rows().length; i++) {
    await sleep(100);
  }
  assert.deepEqual(rows().map((x) => x.message), ["Sent from the train"]);
  assert.equal(await page.evaluate(() => fbQueue().length), 0);
  await context.close();
});
