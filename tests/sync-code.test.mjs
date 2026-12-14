/* Sync codes (sync without Google): make a code in browser A, enter it in browser B, and progress moves across.
   Runs the real Worker code locally (tests/helpers/api.mjs), with Google sign-in switched off as on a setup without it. */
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
const cloud = () => ({ api: api.url, googleClientId: "" });
async function device(prog) {
  const o = await openApp(app, { cloud: cloud() });
  await seed(o.page, { cards, prog });
  return o;
}
const card = (page, i, mode = "h") => page.evaluate(([i, m]) => dbGet("prog", "d1").then((p) => ((p.m || {})[m] || {})[i] || null), [i, mode]);
const synced = (page) => page.waitForFunction(() => +localStorage.getItem("clLast") > 0 && !clBusy, null, { timeout: 15000 });
const visible = (page, sel) => page.waitForSelector(sel, { state: "visible" });

test("make a code on one device, enter it on another: progress moves both ways", async () => {
  const A = await device({ m: { h: { 0: R(T0 + 1000, 3) } } });
  await A.page.evaluate(() => openSettings("sync"));
  assert.ok(await A.page.isHidden("#gbtn"), "no Google button without a Google client id");
  await A.page.click("#acnew");
  await visible(A.page, "#dlgi");
  await A.page.fill("#dlgi", "Mei");
  await A.page.click("#dlgo");
  await visible(A.page, "#cdlgc");
  const code = (await A.page.textContent("#cdlgc")).trim();
  assert.match(code, /^([0-9A-Z]{4}-){4}[0-9A-Z]{4}$/, "the code is shown right after it is made");
  await A.page.waitForSelector("#cdlgq svg");
  assert.equal(await A.page.textContent("#cdlgo"), "I saved it");
  await A.page.click("#cdlgo");
  await synced(A.page);
  assert.equal(await A.page.textContent("#acn"), "Mei");

  const B = await device({ m: { h: { 1: R(T0 + 2000, 2) } } });
  await B.page.evaluate(() => openSettings("sync"));
  await B.page.click("#achave");
  await visible(B.page, "#sci");
  await B.page.waitForFunction(() => document.activeElement === $("sci"), null, { timeout: 2000 }).catch(() => {}); // the page focuses the box a moment after it opens
  await B.page.fill("#sci", code.toLowerCase().replace(/-/g, " ").slice(0, 10));
  assert.match(await B.page.textContent("#scs"), /of 20 characters/, "a short code says how far along it is");
  await B.page.fill("#sci", code.toLowerCase().replace(/-/g, " "));
  assert.equal(await B.page.textContent("#scs"), "Looks right.");
  await B.page.click("#scgo");
  await visible(B.page, "#sydt");
  assert.equal(await B.page.textContent("#sydt"), "Welcome back, Mei", "the restored page greets the account");
  await synced(B.page);
  assert.equal((await card(B.page, 0)).t, T0 + 1000, "B has A's answer");
  await A.page.evaluate(() => cloudSync());
  assert.equal((await card(A.page, 1)).t, T0 + 2000, "and A gets B's");

  // B can show the code again, hidden until asked
  await B.page.click("#sydgo");
  await B.page.evaluate(() => openSettings("sync"));
  await B.page.click("#accode");
  await visible(B.page, "#cdlgs");
  assert.ok(await B.page.isHidden("#cdlgc"), "hidden until Show");
  await B.page.click("#cdlgs");
  assert.equal((await B.page.textContent("#cdlgc")).trim(), code);
  await B.page.click("#cdlgo");
  assert.deepEqual([...A.errors, ...B.errors], []);
});

test("a typo is caught before anything is sent; a new code signs the other device out", async () => {
  const A = await device({});
  const code = await A.page.evaluate(async () => {
    const r = await api("POST", "/auth/code/new", { device: devId() });
    LS.set("clTok", r.token);
    LS.set("clUser", JSON.stringify(r.user));
    LS.set("clCode", r.code);
    return r.code;
  });
  const B = await device({});
  const sent = [];
  B.page.on("request", (r) => r.url().includes("/auth/code") && sent.push(r.url()));
  const last = code.slice(-1) === "A" ? "B" : "A";
  assert.equal(await B.page.evaluate((c) => codeSignIn(c), code.slice(0, -1) + last), false);
  assert.match(await B.page.textContent("#acs"), /typo/);
  assert.deepEqual(sent, [], "a typo never reaches the server");
  assert.equal(await B.page.evaluate((c) => codeSignIn(c), code), true);

  await A.page.evaluate(() => openSettings("sync"));
  await A.page.click("#accode");
  await A.page.click("#cdlgn");
  await visible(A.page, "#dlgo");
  await A.page.click("#dlgo");
  await A.page.waitForFunction((old) => localStorage.getItem("clCode") !== old, code);
  await B.page.evaluate(() => cloudSync());
  assert.equal(await B.page.evaluate(() => clSignedIn()), false, "B is signed out by the new code");
  assert.deepEqual([...A.errors, ...B.errors], []);
});

test("a sync code link signs a device in, and leaves the address bar clean", async () => {
  const A = await device({ m: { h: { 2: R(T0 + 3000, 1) } } });
  const code = await A.page.evaluate(async () => {
    const r = await api("POST", "/auth/code/new", { device: devId() });
    LS.set("clTok", r.token);
    LS.set("clCode", r.code);
    await cloudSync();
    return r.code;
  });
  const B = await device({});
  await B.page.evaluate((c) => (location.hash = "code=" + c), code);
  await B.page.reload();
  await visible(B.page, "#dlgo");
  assert.equal(new URL(B.page.url()).hash, "", "the code is gone from the address at once");
  await B.page.click("#dlgo");
  await synced(B.page);
  assert.ok(await card(B.page, 2), "B has A's progress");
  assert.deepEqual([...A.errors, ...B.errors], []);
});
