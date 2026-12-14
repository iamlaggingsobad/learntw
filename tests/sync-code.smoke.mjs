/* Sync codes on a published site against the real API (CI runs it on the live site after each release, once the API
   is deployed: preview links of later pushes still talk to the released API). Not part of npm test. Run it with
     SITE_URL=https://learntw.iamlaggingsobad.workers.dev/ npm run test:sync-live
   Device A makes a code and pushes a card, device B enters the code and pulls it, then A deletes the account, so the
   check leaves nothing behind. */
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { closeBrowser } from "./helpers/app.mjs";
import { openSite } from "./helpers/site.mjs";

const URL_ = process.env.SITE_URL;
if (!URL_) {
  throw new Error("set SITE_URL to the site to check, such as https://learntw.iamlaggingsobad.workers.dev/");
}
after(closeBrowser);

const skipNotes = () => {
  Object.entries({ seenV: "v999.0.0", iosTip: "1", ob: "1", tipx: "1", si: "0", aa: "0", rb: "0" }).forEach(([k, v]) => localStorage.getItem(k) || localStorage.setItem(k, v));
};

test(`${URL_}: a sync code made on one device opens the same progress on another`, { timeout: 2 * 60_000 }, async () => {
  const A = await openSite({ url: URL_ }, { init: skipNotes });
  const B = await openSite({ url: URL_ }, { init: skipNotes });
  await B.page.evaluate(() => openSettings("sync"));
  assert.ok(await B.page.isVisible("#achave"), "Settings offers I have a code");

  const code = await A.page.evaluate(async () => {
    const r = await api("POST", "/auth/code/new", { device: devId(), nickname: "CI check" });
    LS.set("clTok", r.token);
    await api("POST", "/sync/push", { device: devId(), cards: [{ deck: "ci-check", mode: "h", card: "好|hǎo|good", rec: { b: 1, d: 0, s: 1, r: 1, w: 0, t: Date.now() - 60000 } }] });
    return r.code;
  });
  try {
    const got = await B.page.evaluate(async (code) => {
      const r = await api("POST", "/auth/code", { code: normCode(code), device: devId() });
      LS.set("clTok", r.token);
      const p = await api("GET", "/sync/pull?device=" + devId() + "&since=0");
      return { nick: r.user.nickname, cards: p.cards.map((c) => c.deck + "/" + c.card) };
    }, code);
    assert.deepEqual(got, { nick: "CI check", cards: ["ci-check/好|hǎo|good"] });
  } finally {
    await A.page.evaluate(() => api("DELETE", "/me"));
  }
  const gone = await B.page.evaluate(() => fetch(CL.api + "/me", { headers: { Authorization: "Bearer " + clTok() } }).then((r) => r.status));
  assert.equal(gone, 401, "the check's account is deleted");
  assert.deepEqual([...A.errors, ...B.errors], []);
  await A.context.close();
  await B.context.close();
});
