/* The line page (UI revamp phase 6): a book as a metro line with its station map and ticket, the Change ride sheet
   with every ride option, the ⋯ menu with line colour and book options, and importing a deck as a new line. */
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

async function line(opts = {}) {
  const o = await openApp(app, { device: "android", ...opts });
  await seed(o.page, { cards, local: { si: "0", ob: "1" } });
  await o.page.evaluate(() => openDeck("d1"));
  await o.page.waitForTimeout(400);
  return o;
}

test("the line page: header, stations, ticket with Depart above the side trips on one phone screen", async () => {
  const { page, context, errors } = await line();
  assert.match(await page.innerText("#dz"), /淡水信義線/);
  assert.match(await page.innerText("#dsb"), /0 of 6 stamps · 40 words/);
  assert.equal(await page.locator("#lst .lm").count(), 6);
  assert.equal(await page.getAttribute("#lst .lm.cur", "aria-current"), "step");
  assert.match(await page.innerText("#dkt"), /淡水/);
  assert.match(await page.innerText("#dken"), /Tamsui/);
  assert.match(await page.innerText("#dklk"), /lesson 紅01/i);
  assert.match(await page.innerText("#dks"), /10 new/);
  assert.match(await page.innerText("#dkm"), /\d+\s*min/);
  assert.match(await page.innerText("#start"), /Depart · 淡水/);
  const dep = await page.locator("#start").boundingBox();
  assert.ok(dep.y + dep.height <= page.viewportSize().height - 80, "Depart fits above the tab bar");
  const trips = await page.locator(".ltr").boundingBox();
  assert.ok(trips.y > dep.y, "side trips come after the ticket");
  const route = await page.locator(".lrt").boundingBox();
  assert.ok(route.y > dep.y && route.y < trips.y, "a phone's route comes between the ticket and the side trips (A)");
  assert.deepEqual(errors, []);
  await context.close();
});

test("this line's numbers: the board, the words by stage; no week or calendar on the line page", async () => {
  const { page, context, errors } = await line();
  assert.equal(await page.locator("#lbd .ws").count(), 4);
  assert.match(await page.innerText("#lbd"), /待複習[\s\S]*正確[\s\S]*已學[\s\S]*熟練/);
  assert.match(await page.innerText("#lsg"), /New\s*\d+/);
  assert.equal(await page.locator("#dk #hm, #dk .dep, #dk #stt").count(), 0, "the week and the calendar stay on Today");
  assert.ok(await page.isHidden("#ltw"), "no trickiest words before any are missed");
  assert.deepEqual(errors, []);
  await context.close();
});

test("a phone shows five stations round the next one; All stations opens the rest", async () => {
  const { page, context, errors } = await openApp(app, { device: "android" });
  await seed(page, { cards, local: { si: "0", ob: "1" } });
  await page.evaluate(() => openDeck("d1"));
  await page.waitForTimeout(400);
  const n = await page.locator("#lst .lm").count();
  if (n > 5) {
    assert.equal(await page.locator("#lst .lm:visible").count(), 5);
    await page.click("#lstall");
    assert.equal(await page.locator("#lst .lm:visible").count(), n);
  } else {
    assert.ok(await page.isHidden("#lstall"), "no All stations for a short line");
  }
  assert.deepEqual(errors, []);
  await context.close();
});

test("a computer: the route as a map across the top, then the ticket, side trips and this line side by side (B)", async () => {
  const { page, context, errors } = await openApp(app, { device: "desktop" });
  await seed(page, { cards, local: { si: "0", ob: "1" } });
  await page.evaluate(() => openDeck("d1"));
  await page.waitForTimeout(900); // the ticket rises in over .42s
  const [rt, tk, tr, sx] = await Promise.all([".lrt", "#dktx", ".ltr", "#lsx"].map(s => page.locator(s).boundingBox()));
  assert.ok(rt.y + rt.height <= tk.y, "the map is above the ticket");
  assert.ok(Math.abs(tk.y - tr.y) < 4 && Math.abs(tk.y - sx.y) < 4, "three columns in one row");
  assert.ok(tk.x < tr.x && tr.x < sx.x);
  const lm = await page.locator("#lst .lm").all();
  const ys = await Promise.all(lm.map(l => l.boundingBox().then(b => b.y)));
  assert.ok(Math.max(...ys) - Math.min(...ys) < 2, "every station in one row");
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector("#lst .lm .st-zh")).writingMode), "vertical-rl");
  assert.deepEqual(errors, []);
  await context.close();
});

test("a station tap rides only that station; a second tap goes back to all", async () => {
  const { page, context, errors } = await line();
  await page.click("#lst .lm >> nth=2");
  await page.waitForTimeout(200);
  assert.deepEqual(await page.evaluate(() => lr), ["B1L03", "B1L03"]);
  assert.match(await page.innerText("#dkt"), /北投/, "Book 1 lesson 3 is 北投");
  assert.match(await page.innerText("#dkk"), /your ride/i);
  await page.click("#lst .lm.cur");
  await page.waitForTimeout(200);
  assert.equal(await page.evaluate(() => lr), null);
  assert.deepEqual(errors, []);
  await context.close();
});

test("Change ride holds every ride option; Escape and back close it; Depart starts the ride", async () => {
  const { page, context, errors } = await line();
  await page.click("#dcr");
  await page.waitForTimeout(400);
  for (const id of ["#m_h", "#m_p", "#m_e"]) {
    assert.ok(await page.locator("#seg label:has(" + id + ")").isVisible(), id);
  }
  for (const id of ["#lf", "#lt", "#lq1", "#lqa", "#nm", "#np", "#nnm", "#nnp", "#rdgo", "#rdrst"]) {
    assert.ok(await page.isVisible(id), id + " in the sheet");
  }
  await page.click("#rdlen button[data-n='40']");
  assert.equal(await page.evaluate(() => $("n").value), "40");
  assert.equal(await page.evaluate(() => localStorage.getItem("n@d1")), "40");
  await page.click("#seg label:has(#m_p)");
  assert.equal(await page.evaluate(() => modeKey()), "hp");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(400);
  assert.ok(await page.isHidden("#ride"));
  await page.click("#dcr");
  await page.waitForTimeout(400);
  await page.click("#rdrst");
  assert.equal(await page.evaluate(() => modeKey()), "h");
  assert.equal(await page.evaluate(() => $("n").value), "20");
  await page.click("#rdgo");
  await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => cur_()), "quiz");
  assert.ok(await page.isHidden("#ride"));
  assert.deepEqual(errors, []);
  await context.close();
});

test("Today's Change ride opens the line page with the sheet", async () => {
  const { page, context, errors } = await openApp(app, { device: "desktop" });
  await seed(page, { cards, local: { si: "0", ob: "1" } });
  await page.click("#tkbk");
  await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => cur_()), "dk");
  assert.ok(await page.isVisible("#ride"));
  assert.deepEqual(errors, []);
  await context.close();
});

test("⋯ menu: line colour, rename, reset, delete and settings; the colour sticks", async () => {
  const { page, context, errors } = await line();
  await page.click("#dmo");
  for (const id of ["#ren", "#reset", "#del"]) {
    assert.ok(await page.isVisible(id), id);
  }
  await page.click("#dcol .sw-c >> nth=3");
  assert.equal(await page.evaluate(() => localStorage.getItem("line@d1")), "3");
  assert.match(await page.innerText("#dz"), /中和新蘆線/);
  await page.keyboard.press("Escape");
  assert.ok(await page.isHidden("#dmenu"));
  assert.deepEqual(errors, []);
  await context.close();
});

test("import: a file of your own named like a book still rides a free line (the Taipei Metro is the app's own books')", async () => {
  const { page, context, errors } = await openApp(app, { device: "android" });
  await page.evaluate(() => {
    localStorage.setItem("ob", "1");
    $("new").click();
  });
  const tsv = cards.slice(0, 12).map((c) => [c.h, c.p, c.e, c.g + "-I-01"].join("\t")).join("\n");
  await page.setInputFiles("#file", { name: "ACICC_Book1.tsv", mimeType: "text/tab-separated-values", buffer: Buffer.from(tsv) });
  await page.waitForTimeout(400);
  await page.fill("#dn", "ACICC Book 1");
  await page.waitForTimeout(100);
  assert.ok(await page.isVisible("#impick"), "the free line picker");
  assert.ok(await page.isHidden("#imcol"), "no Taipei colours");
  await page.click("#save");
  await page.waitForSelector("#imdone:not(.hid)");
  const d = await page.evaluate(async () => (await dbAll("decks"))[0]);
  assert.equal(d.pre, false, "marked as your own");
  assert.ok(+(await page.evaluate((id) => localStorage.getItem("line@" + id), d.id)) >= 6, "a line outside the Taipei Metro");
  assert.equal(await page.evaluate((d) => acicc(d), d), -1);
  assert.deepEqual(errors, []);
  await context.close();
});

test("import: fields, a free line picked (lessons shown as its stations), then the new line", async () => {
  const { page, context, errors } = await openApp(app, { device: "android" });
  await page.evaluate(() => {
    localStorage.setItem("ob", "1");
    $("new").click();
  });
  const tsv = cards.slice(0, 12).map((c) => [c.h, c.p, c.e, c.g + "-I-01"].join("\t")).join("\n");
  await page.setInputFiles("#file", { name: "Mine.tsv", mimeType: "text/tab-separated-values", buffer: Buffer.from(tsv) });
  await page.waitForTimeout(400);
  assert.ok(await page.isHidden("#impk"), "the file picker steps aside");
  assert.match(await page.innerText("#imc"), /12 words, \d stations?/);
  assert.equal(await page.innerText("#save"), "Import 12 words");
  await page.fill("#dn", "My line");
  /* not an ACICC book: it rides a free line, the next one suggested, with its lessons shown as the line's stations */
  assert.ok(await page.isVisible("#impick"), "the line picker");
  assert.ok(await page.isHidden("#imcol"), "no Taipei colours");
  const opts = page.locator("#impl .imo");
  assert.equal(await opts.count(), 3, "the first three lines");
  assert.match(await opts.nth(0).innerText(), /機場捷運\s+Suggested[\s\S]*Taoyuan Airport MRT · 22 stations/);
  assert.equal(await page.innerText("#immore"), "2 more lines");
  assert.match(await page.innerText("#imst"), /台北車站[\s\S]*Lesson 1/);
  await opts.nth(1).click();
  assert.match(await page.innerText("#imst"), /北屯總站[\s\S]*Lesson 1/, "the stations follow the line picked");
  await page.click("#save");
  await page.waitForSelector("#imdone:not(.hid)");
  const id = await page.evaluate(async () => (await dbAll("decks"))[0].id);
  assert.equal(await page.evaluate((id) => localStorage.getItem("line@" + id), id), "7");
  assert.match(await page.innerText("#imdl"), /^台中捷運綠線, My line: 北屯總站 103a next$/);
  await page.click("#imgo");
  await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => cur_()), "quiz");
  assert.deepEqual(errors, []);
  await context.close();
});

test("trickiest words use the app's sans fonts, not the old serif", async () => {
  const { page, context, errors } = await openApp(app, { device: "android" });
  await seed(page, { cards, prog: { m: { h: { 0: { b: 1, d: 0, s: 3, r: 1, w: 2, t: 1 } } } }, local: { si: "0", ob: "1", mode: "h" } });
  await page.evaluate(() => openDeck("d1"));
  await page.waitForTimeout(400);
  const f = (s) => page.evaluate((s) => getComputedStyle(document.querySelector(s)).fontFamily, s);
  assert.match(await f("#dw .tw-h"), /^"?Noto Sans TC/);
  assert.match(await f("#dw .tw-e"), /^"?Source Sans 3/);
  assert.deepEqual(errors, []);
  await context.close();
});
