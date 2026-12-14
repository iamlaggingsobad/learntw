/* The preview copy of the site is marked, the live one isn't (src/preview.ts). CI publishes one build to both
   addresses, so the page tells them apart by its own address.
   Acceptance checks:
   - At the preview link the tab says "LearnTW Next", a yellow 施工中 (under construction) strip on top shows the version
     and build and warns that sign-in syncs the real account, a 試營運 Next chip sits by the name in the phone's Today header
     (on PC by the logo), and the install manifest, Home Screen name and icons are the "Next" ones.
   - At the live address none of that shows: plain "LearnTW", its own manifest and icons, no strip.
   - Settings shows the version with the build it came from. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { serveApp, openApp, closeBrowser } from "./helpers/app.mjs";

let app;
before(async () => {
  app = await serveApp();
});
after(async () => {
  await closeBrowser();
  await app.close();
});

const marks = (page) => page.evaluate(() => ({
  title: document.title,
  bar: document.getElementById("pvbar")?.textContent || "",
  manifest: document.querySelector('link[rel="manifest"]').getAttribute("href"),
  touch: document.querySelector('link[rel="apple-touch-icon"]').getAttribute("href"),
  icons: [...document.querySelectorAll('link[rel="icon"]')].map((l) => l.getAttribute("href")),
  iosTitle: document.querySelector('meta[name="apple-mobile-web-app-title"]')?.content || "",
  bar2: document.querySelector('meta[name="theme-color"]').content,
}));

test("the preview link is marked LearnTW Next, with its own name, icons and a strip on top", async () => {
  /* past the first run, so the tabs show */
  const { page, context, errors } = await openApp(app, { at: "https://next-learntw.iamlaggingsobad.workers.dev/", init: () => localStorage.setItem("ob", "1") });
  const m = await marks(page);
  const v = await page.evaluate(() => document.querySelector('meta[name="app-version"]').content);
  assert.equal(m.title, "LearnTW Next");
  assert.equal(m.iosTitle, "LearnTW Next");
  assert.match(m.bar, new RegExp(`^施工中 Under construction · Next ${v} · \\S+ · syncs your real account`));
  assert.ok(await page.isVisible(".tdh-b .pvchip"), "on a phone a 試營運 Next chip sits by the name in the Today header");
  /* under "LearnTW", not beside it, where it ran into the streak on a phone */
  const [nm, ch] = await page.evaluate(() => {
    const g = document.createRange();
    g.selectNodeContents(document.querySelector(".tdh-b>span").firstChild);
    return [g.getBoundingClientRect(), document.querySelector(".tdh-b .pvchip").getBoundingClientRect()].map((r) => ({ top: r.top, bottom: r.bottom }));
  });
  assert.ok(ch.top >= nm.bottom - 1, "the chip sits under LearnTW");
  assert.equal(await page.isVisible(".tb-brand .pvchip"), false, "the chip by the logo is for PC only");
  await page.setViewportSize({ width: 1280, height: 800 });
  assert.ok(await page.isVisible(".tb-brand .pvchip"), "on PC a 試營運 Next chip sits by the logo in the sidebar");
  assert.ok(await page.isVisible("#pvbar"), "the strip shows");
  assert.equal(m.manifest, "manifest-next.json");
  assert.equal(m.touch, "icons/next-apple-touch-icon.png");
  assert.ok(m.icons.every((h) => h.startsWith("icons/next-")), m.icons.join());
  assert.equal(m.bar2, "#ffd100");
  /* every file it points to is published */
  for (const f of [m.manifest, m.touch, ...m.icons]) {
    assert.equal((await page.request.get(app.url + f)).status(), 200, f);
  }
  const man = await (await page.request.get(app.url + "manifest-next.json")).json();
  assert.equal(man.name, "LearnTW Next");
  for (const i of man.icons) {
    assert.equal((await page.request.get(app.url + i.src)).status(), 200, i.src);
  }
  /* the theme switch keeps the preview's bar colour */
  await page.click("#thm");
  assert.equal(await page.evaluate(() => document.querySelector('meta[name="theme-color"]').content), "#ffd100");
  /* the strip can be hidden, to see the app as the live one looks, and Settings brings it back */
  await page.setViewportSize({ width: 412, height: 860 });
  await page.click("#pvbar .pvx");
  assert.equal(await page.isVisible("#pvbar"), false, "the × hides the strip");
  assert.equal(await page.isVisible(".pvchip"), false, "and the chips");
  assert.notEqual(await page.evaluate(() => document.querySelector('meta[name="theme-color"]').content), "#ffd100", "and the yellow status bar");
  await page.reload();
  assert.equal(await page.isVisible("#pvbar"), false, "still hidden after a reload");
  await page.evaluate(() => openSettings());
  await page.evaluate(() => setPage("help"));
  assert.equal((await page.textContent("#setpv")).trim(), "Show preview strip");
  await page.click("#setpv");
  assert.ok(await page.isVisible("#pvbar"), "Settings brings it back");
  assert.equal(await page.evaluate(() => document.querySelector('meta[name="theme-color"]').content), "#ffd100");
  assert.deepEqual(errors, []);
  /* the page may still be loading fonts and books through the `at` route: drop those, don't fail on them */
  await context.unrouteAll({ behavior: "ignoreErrors" });
  await context.close();
});

test("the live address shows plain LearnTW, with no strip", async () => {
  const { page, context, errors } = await openApp(app, { at: "https://learntw.iamlaggingsobad.workers.dev/" });
  const m = await marks(page);
  assert.equal(m.title, "LearnTW");
  assert.equal(m.bar, "");
  assert.equal(await page.$(".pvchip"), null);
  assert.equal(m.manifest, "manifest.json");
  assert.equal(m.touch, "icons/apple-touch-icon.png");
  assert.ok(m.icons.every((h) => !h.includes("next-")), m.icons.join());
  assert.notEqual(m.bar2, "#ffd100");
  /* Settings: version and the build it came from */
  await page.evaluate(() => openSettings());
  assert.match(await page.textContent("#setv"), /^LearnTW · v\d+\.\d+\.\d+ \(\S+\)$/);
  assert.deepEqual(errors, []);
  /* the page may still be loading fonts and books through the `at` route: drop those, don't fail on them */
  await context.unrouteAll({ behavior: "ignoreErrors" });
  await context.close();
});
