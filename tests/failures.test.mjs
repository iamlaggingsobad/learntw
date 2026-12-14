/* When things go wrong outside the app: the account server is down, slow, never answers, refuses (rate limit) or
   answers garbage; GitHub refuses a download; the list of books is slow; the phone is offline. In every case the app
   keeps working on the device, says what happened in plain words, throws no errors, and catches up afterwards. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { serveApp, openApp, closeBrowser, fixture, seed, startSession, sleep, openLines } from "./helpers/app.mjs";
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

/* what the fake network does to requests for the account server: "ok" passes them on */
function serverSwitch() {
  const s = { mode: "ok", delay: 0 };
  s.fake = async (route, u) => {
    if (!u.startsWith(api.url) || s.mode === "ok") {
      if (u.startsWith(api.url) && s.delay) {
        await sleep(s.delay);
      }
      return false;
    }
    if (s.mode === "down") {
      await route.abort("connectionrefused");
    } else if (s.mode === "429") {
      await route.fulfill({ status: 429, contentType: "application/json", headers: { "Retry-After": "60" }, body: JSON.stringify({ error: "too many requests, try again in a minute" }) });
    } else if (s.mode === "500") {
      /* a proxy's error page: not JSON */
      await route.fulfill({ status: 502, contentType: "text/html", body: "<html><body>Bad gateway</body></html>" });
    } else if (s.mode === "hang") {
      /* the request is never answered */
      await new Promise(() => {});
    }
    return true;
  };
  return s;
}

async function signedIn(sub, net) {
  const o = await openApp(app, { cloud: { api: api.url, googleClientId: api.clientId }, fake: net.fake });
  await seed(o.page, { cards, local: { si: "0", aa: "0", rb: "0" } });
  await o.page.evaluate((c) => onGoogle({ credential: c }), await api.googleToken(sub));
  await o.page.waitForFunction(() => !!localStorage.getItem("clLast"));
  return o;
}
/* answers one card right, in pinyin */
async function answerOne(page) {
  await startSession(page, "p");
  await page.fill("#ansbox input", await page.evaluate(() => cur.c.p));
  await page.click("#go");
  await page.waitForSelector("#fb.ok");
}
const answered = (page) => page.evaluate(() => dbGet("prog", "d1").then((p) => Object.keys(((p || {}).m || {}).p || {}).length));
const status = (page) => page.evaluate(() => $("acs").textContent);

for (const [mode, says] of [
  ["down", /Couldn’t sync: can’t reach the server/],
  ["429", /Couldn’t sync: too many requests, try again in a minute/],
  ["500", /Couldn’t sync: the server answered 502/],
]) {
  test(`account server ${mode}: studying still works, sync says why, and catches up once it's back`, async () => {
    const net = serverSwitch();
    const { page, context, errors } = await signedIn("fail-" + mode, net);
    net.mode = mode;
    await answerOne(page);
    assert.equal(await answered(page), 1, "the answer is saved on the device");
    assert.equal(await page.evaluate(() => cloudSync()), undefined);
    assert.match(await status(page), says);
    assert.equal(await page.evaluate(() => clSignedIn()), true, "a failed sync doesn't sign you out");

    net.mode = "ok";
    const r = await page.evaluate(() => cloudSync());
    assert.ok(r && r.pushed >= 1, "the waiting answer is sent: " + JSON.stringify(r));
    assert.match(await status(page), /Synced just now/);
    assert.deepEqual(errors, []);
    await context.close();
  });
}

test("account server that never answers: sync gives up after a while instead of staying busy for good", async () => {
  const net = serverSwitch();
  const { page, context, errors } = await signedIn("fail-hang", net);
  assert.equal(await page.evaluate(() => CL.ms), 60000, "a minute: long enough for a big first sync on a weak signal");
  await page.evaluate(() => {
    CL.ms = 1500;
  });
  net.mode = "hang";
  const t = Date.now();
  assert.equal(await page.evaluate(() => cloudSync()), undefined);
  assert.ok(Date.now() - t < 6000, "gave up in time");
  assert.match(await status(page), /Couldn’t sync: the server didn’t answer/);
  assert.equal(await page.evaluate(() => clBusy), false, "the next sync can run");

  net.mode = "ok";
  await answerOne(page);
  const r = await page.evaluate(() => cloudSync());
  assert.ok(r && r.pushed >= 1, JSON.stringify(r));
  assert.deepEqual(errors, []);
  await context.close();
});

test("a slow account server doesn't hold up studying", async () => {
  const net = serverSwitch();
  const { page, context, errors } = await signedIn("fail-slow", net);
  net.delay = 2500;
  const syncing = page.evaluate(() => cloudSync());
  const t = Date.now();
  await answerOne(page);
  assert.ok(Date.now() - t < 2500, "the answer didn't wait for the server");
  assert.equal(await answered(page), 1);
  await syncing;
  net.delay = 0;
  const r = await page.evaluate(() => cloudSync());
  assert.ok(r && r.pushed >= 1, "the answer made during the slow sync is sent next time: " + JSON.stringify(r));
  assert.deepEqual(errors, []);
  await context.close();
});

test("offline and signed in: no sync attempt, the account says so, and it syncs when back online", async () => {
  const net = serverSwitch();
  const { page, context, errors } = await signedIn("fail-offline", net);
  await context.setOffline(true);
  await answerOne(page);
  let asked = 0;
  page.on("request", (r) => {
    if (r.url().startsWith(api.url)) {
      asked++;
    }
  });
  assert.equal(await page.evaluate(() => cloudSync()), undefined);
  assert.equal(asked, 0, "no request while offline");
  assert.match(await status(page), /Offline\. Changes sync when you’re back online\./);
  await context.setOffline(false);
  await page.waitForFunction(() => /Synced just now/.test($("acs").textContent), null, { timeout: 10000 });
  assert.deepEqual(errors, []);
  await context.close();
});

/* a book download on a site that can't serve it goes to GitHub, which may refuse */
for (const [what, fake, says] of [
  ["refuses (rate limit)", (route) => route.fulfill({ status: 403, contentType: "application/json", body: JSON.stringify({ message: "API rate limit exceeded" }) }), /Couldn’t install: GitHub download failed \(403, rate limit, try again in a while\)/],
  ["is down", (route) => route.abort("connectionrefused"), /Couldn’t install: /],
]) {
  test(`installing a book while GitHub ${what}: a clear message, and the app still works`, async () => {
    const { page, context, errors } = await openApp(app, {
      fake: async (route, u) => {
        if (u.startsWith("https://api.github.com/")) {
          await fake(route);
          return true;
        }
        return false;
      },
    });
    await seed(page, { cards, local: { si: "0", aa: "0", rb: "0" } });
    await page.evaluate(() => trip());
    await openLines(page);
    await page.waitForSelector("#ghnew .gh-row button");
    await page.click("#ghnew .gh-row button");
    await page.waitForFunction(() => /Couldn’t install/.test(($("bm") || {}).textContent || ""), null, { timeout: 10000 });
    assert.match(await page.textContent("#bm"), says);
    assert.equal(await page.evaluate(() => ghInst), false, "another try is possible");
    await answerOne(page);
    assert.equal(await answered(page), 1, "studying still works");
    assert.deepEqual(errors, []);
    await context.close();
  });
}

test("a slow list of books doesn't hold up the home screen", async () => {
  const { page, context, errors } = await openApp(app, {
    fake: async (route, u) => {
      if (u.endsWith("/decks/index.json")) {
        await sleep(4000);
        await route.continue();
        return true;
      }
      return false;
    },
  });
  await seed(page, { cards, local: { si: "0", aa: "0", rb: "0" } });
  await page.evaluate(() => trip());
  await openLines(page);
  assert.ok(await page.isVisible("#decks .deck"), "your books show at once");
  await answerOne(page);
  assert.equal(await answered(page), 1);
  await page.evaluate(() => trip());
  await openLines(page);
  await page.waitForSelector("#ghnew .gh-row", { timeout: 10000 });
  assert.deepEqual(errors, []);
  await context.close();
});
