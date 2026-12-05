/* The help button: Hint, then More help, then Show answer. In v1.7.1 More help showed the whole card, so it gave the
   answer away just like Show answer. Now it shows the rest of the card with the asked field still half blanked out. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { serveApp, openApp, closeBrowser, seed, startSession } from "./helpers/app.mjs";

let app;
before(async () => {
  app = await serveApp();
});
after(async () => {
  await closeBrowser();
  await app.close();
});

const cards = [{ h: "蘋果", p: "píng guǒ", e: "apple", x: "我買了一個蘋果。", xp: "wǒ mǎi le yí ge píng guǒ 。", xe: "I bought an apple.", g: "B1L02" }];

for (const [mode, answer, partial] of [["h", "蘋果", "蘋＿"], ["p", "píng guǒ", "pí__ gu_"], ["e", "apple", "app__"]]) {
  test(`More help doesn't show the answer (typing ${mode})`, async () => {
    const { page, context, errors } = await openApp(app);
    await seed(page, { cards, local: { si: "0", aa: "0", rb: "0" } });
    await startSession(page, mode);
    await page.click("#hint");
    assert.match(await page.textContent("#hb"), /Hint/);
    await page.click("#hint");
    const ip = await page.innerText("#ip");
    assert.ok(ip.includes(partial), "half of the answer: " + ip);
    const shown = mode === "h" ? ip.replace("蘋＿", "") : ip;
    assert.ok(!shown.includes(answer), "the answer itself isn't shown: " + ip);
    assert.ok(ip.includes(mode === "h" ? "píng guǒ" : "蘋果"), "the rest of the card is");
    assert.equal(await page.isVisible("#ip"), true);

    await page.click("#hint");
    assert.ok((await page.innerText("#qp")).includes("蘋"), "Show answer fills in the card");
    assert.equal(await page.isVisible("#ip"), false, "the half-blanked card goes away");
    assert.deepEqual(errors, []);
    await context.close();
  });
}
