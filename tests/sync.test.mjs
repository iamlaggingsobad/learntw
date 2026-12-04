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

test("B1: a push still being written while another device pulls isn't lost", async () => {
  const A = await device("slow-push", {}, []);
  await sync(A.page);
  const pulledAt = Date.now(); // the test API runs in this process: A's last pull happened just before this
  const B = await device("slow-push", { m: { h: { 5: R(T0, 1) } } }, []);
  await sync(B.page);
  /* B's push started a minute before A's pull, but its rows were written after it (a big push in 200-row chunks):
     the server stamps rows with the push's start time */
  api.exec("UPDATE cards SET updated_at = ? WHERE updated_at > ?", pulledAt - 60000, pulledAt - 1);
  await sync(A.page);
  assert.ok(await card(A.page, 5), "A still gets B's answer");
  assert.deepEqual([...A.errors, ...B.errors], []);
});

test("B2: a device whose clock is a day ahead doesn't win over newer answers", async () => {
  const DAY = 86400000;
  const now = Date.now();
  /* A answered a minute ago; B answered two minutes ago, but its clock says that was tomorrow */
  const A = await device("clock", { m: { h: { 0: R(now - 60000, 2) } } }, []);
  const B = await openApp(app, { cloud: { api: api.url, googleClientId: api.clientId } });
  /* from the next page load on (seed reloads), this browser's clock runs a day ahead */
  await B.context.addInitScript((DAY) => {
    const real = Date.now;
    Date.now = () => real() + DAY;
  }, DAY);
  await seed(B.page, { cards, prog: { m: { h: { 0: R(now - 120000 + DAY, 3) } } }, logs: [] });
  await B.page.evaluate((c) => onGoogle({ credential: c }), await api.googleToken("clock"));
  await sync(B.page);
  await sync(A.page);
  assert.equal((await card(A.page, 0)).t, now - 60000, "A keeps its newer answer");
  const b = await card(B.page, 0);
  assert.ok(Math.abs(b.t - (now - 60000)) < 1000, "B takes A's answer, not its own from 'tomorrow'");
  assert.deepEqual(await sync(B.page), { pushed: 0, pulled: 0 }, "B's fixed copy matches the server's: nothing to resend");
  assert.match(await B.page.evaluate(() => $("acs").textContent), /clock looks wrong/);
  assert.deepEqual([...A.errors, ...B.errors], []);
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

/* ---- fixes from the bug scan ---- */
const past = "2026-11-20";
async function signedIn(sub, prog, logs, local = {}) {
  const o = await openApp(app, { cloud: { api: api.url, googleClientId: api.clientId } });
  await seed(o.page, { cards, prog, logs, local });
  await o.page.evaluate((c) => onGoogle({ credential: c }), await api.googleToken(sub));
  return o;
}

test("signing in again keeps this device's own past answers", async () => {
  /* both devices have synced before (clInit), each with its own answers on a past day */
  const A = await signedIn("again", {}, [{ id: past, n: 5, ok: 5 }], { clInit: "1" });
  const B = await signedIn("again", {}, [{ id: past, n: 3, ok: 3 }], { clInit: "1" });
  await sync(A.page);
  assert.deepEqual(await day(A.page, past), [8, 8]);
  /* B signs out and in: its next sync is a "first" sync again, which sends its days as history */
  await B.page.evaluate(() => clForget());
  await B.page.evaluate((c) => onGoogle({ credential: c }), await api.googleToken("again"));
  assert.deepEqual(await day(B.page, past), [8, 8], "B still counts its own 3 answers");
  await sync(A.page);
  assert.deepEqual(await day(A.page, past), [8, 8]);
  assert.deepEqual([...A.errors, ...B.errors], []);
});

test("restoring a backup on a signed-in device doesn't count a day twice", async () => {
  const B = await signedIn("restore", {}, [], { clInit: "1" });
  const A = await signedIn("restore", {}, [{ id: past, n: 5, ok: 4 }], { clInit: "1" });
  /* B, which hasn't synced since A did, restores a backup that A made: the same 5 answers */
  await B.page.evaluate((past) => importProgress({ v: 3, decks: [], log: [{ id: past, n: 5, ok: 4, mn: 5, mok: 4 }] }), past);
  await sync(B.page);
  await sync(A.page);
  assert.deepEqual(await day(A.page, past), [5, 4], "A: not 10");
  assert.deepEqual(await day(B.page, past), [5, 4], "B: not 10");
  assert.deepEqual([...A.errors, ...B.errors], []);
});

test("a renamed book keeps syncing with the same book on other devices", async () => {
  const A = await device("renamer", {}, []);
  const B = await device("renamer", {}, []);
  await A.page.evaluate(() => openDeck("d1"));
  await A.page.waitForTimeout(200);
  A.page.evaluate(() => $("ren").onclick());
  await A.page.waitForSelector("#dlgi", { state: "visible" });
  await A.page.fill("#dlgi", "My first book");
  await A.page.click("#dlgo");
  await A.page.waitForTimeout(300);
  assert.equal(await A.page.evaluate(() => dbGet("decks", "d1").then((d) => d.name)), "My first book");
  await A.page.evaluate((r) => dbGet("prog", "d1").then((p) => {
    p.m = { h: { 7: r } };
    prog = p;
    return dbPut("prog", p);
  }), R(T0 + 7000, 1));
  await sync(A.page);
  await sync(B.page);
  assert.ok(await card(B.page, 7), "B gets the answer made in the renamed book");
  assert.deepEqual([...A.errors, ...B.errors], []);
});

test("the wrong-clock fix keeps a card's FSRS memory (L moves with t)", async () => {
  const DAY = 86400000;
  const now = Date.now();
  const B = await openApp(app, { cloud: { api: api.url, googleClientId: api.clientId } });
  await B.context.addInitScript((DAY) => {
    const real = Date.now;
    Date.now = () => real() + DAY;
  }, DAY);
  const t = now + DAY - 5000;
  await seed(B.page, { cards, prog: { m: { h: { 1: { ...R(t, 1), S: 3.2, D: 5, L: t } } } }, logs: [] });
  await B.page.evaluate((c) => onGoogle({ credential: c }), await api.googleToken("fsrs-clock"));
  const c = await card(B.page, 1);
  assert.ok(Math.abs(c.t - (now - 5000)) < 2000, "t moved onto the server's clock");
  assert.equal(c.L, c.t, "L moved with it");
  assert.equal(c.S, 3.2, "the FSRS state is still there");
  assert.deepEqual(await sync(B.page), { pushed: 0, pulled: 0 }, "and matches the server's copy");
  assert.deepEqual(B.errors, []);
});

test("a reset deck stays reset when old progress is pulled again", async () => {
  const A = await device("resetter", { m: { h: { 0: R(T0, 3), 1: R(T0 + 1, 2) } } }, []);
  await A.page.evaluate(() => openDeck("d1"));
  await A.page.waitForTimeout(200);
  await A.page.evaluate(() => {
    autoYes = true;
    return $("reset").onclick();
  });
  await A.page.waitForTimeout(300);
  /* a full pull, as after installing another book */
  await A.page.evaluate(() => localStorage.setItem("clSince", "0"));
  await sync(A.page);
  assert.equal(await card(A.page, 0), null, "the old answer didn't come back");
  assert.equal(await card(A.page, 1), null);
  assert.deepEqual(A.errors, []);
});

test("an answer saved while a pull is running isn't overwritten by it", async () => {
  const A = await device("pull-race", {}, []);
  const B = await device("pull-race", { u: { 2: { t: "B's note", at: T0 } } }, []);
  /* while A works through the pull (after reading the notes), an answer for card 9 is saved */
  await A.page.evaluate(async (r) => {
    const db = await dbp;
    const get = LS.get;
    LS.get = (k, d) => {
      /* clInit is read once by the push, then once by the pull, just after it reads the notes */
      if (k === "clInit" && (window.__reads = (window.__reads || 0) + 1) === 2) {
        const t = db.transaction("prog", "readwrite");
        const o = t.objectStore("prog");
        const g = o.get("d1");
        g.onsuccess = () => {
          const p = g.result || { id: "d1", c: {}, m: {} };
          p.m = p.m || {};
          p.m.h = p.m.h || {};
          p.m.h[9] = r;
          o.put(p);
        };
      }
      return get.call(LS, k, d);
    };
  }, R(T0 + 9000, 1));
  await sync(A.page);
  assert.ok(await card(A.page, 9), "the answer made during the pull is still there");
  assert.equal(await A.page.evaluate(() => dbGet("prog", "d1").then((p) => p.u[2].t)), "B's note", "and the pulled note too");
  assert.deepEqual([...A.errors, ...B.errors], []);
});

test("a sync that pulls new answers while a book page is open refreshes it instead of failing", async () => {
  const A = await device("book-page", {}, []);
  const B = await device("book-page", { m: { h: { 4: R(T0 + 9000, 3) } } }, []);
  await sync(B.page);
  /* A is on the book's own page (not home) when the new answer arrives */
  await A.page.evaluate(() => openDeck("d1"));
  const res = await sync(A.page);
  assert.ok(res && res.pulled > 0, "the sync finishes and reports what it pulled");
  assert.ok(await card(A.page, 4), "the pulled answer is saved");
  assert.doesNotMatch(await A.page.evaluate(() => $("acs").textContent), /Couldn/, "no sync error is shown");
  assert.deepEqual([...A.errors, ...B.errors], []);
});
