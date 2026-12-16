/* Screenshot tests: compares a screen with the picture saved for this system and browser.
   - Baselines live in tests/screenshots/<platform>-<browser>/ (linux-chromium, linux-webkit: CI's, committed).
     Fonts draw a little differently on each system, so a picture is only compared with one from the same kind.
   - No baseline yet: this run's picture becomes it, and the test passes (it says so in the log).
   - UPDATE_SCREENSHOTS=1 rewrites the baselines.
   - SKIP_SCREENSHOTS=1 compares nothing (the pre-push hook: this PC's baselines aren't kept in git, so they go stale);
     the test's other checks still run.
   - Every picture and any difference image also go to test-results/screenshots/, which CI uploads, so a person can
     look at the screens of a release without running anything.
   The comparison runs in the browser (a canvas), so no image library is needed. */
import { mkdir, readFile, writeFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { ROOT, BROWSER, launch } from "./app.mjs";

export const BASE_DIR = join(ROOT, "tests", "screenshots", `${process.platform}-${BROWSER}`);
export const OUT_DIR = join(ROOT, "test-results", "screenshots", `${process.platform}-${BROWSER}`);
/* a pixel counts as changed if a colour channel moved by more than this (0–255): hides antialiasing noise */
const PIXEL = 40;
/* the share of changed pixels a screen may have before the test fails */
const SHARE = 0.01;

const exists = (p) => stat(p).then(() => true, () => false);

/** pixel difference of two PNGs: { changed, total, w, h, diff (PNG of the changes, or null) } */
async function compare(a, b) {
  const browser = await launch();
  const page = await browser.newPage();
  try {
    return await page.evaluate(
      async ([a, b, PIXEL]) => {
        const load = (b64) => new Promise((ok, no) => {
          const i = new Image();
          i.onload = () => ok(i);
          i.onerror = no;
          i.src = "data:image/png;base64," + b64;
        });
        const [x, y] = [await load(a), await load(b)];
        if (x.width !== y.width || x.height !== y.height) {
          return { size: `${x.width}×${x.height} vs ${y.width}×${y.height}` };
        }
        const w = x.width;
        const h = x.height;
        const px = (img) => {
          const c = document.createElement("canvas");
          c.width = w;
          c.height = h;
          const g = c.getContext("2d");
          g.drawImage(img, 0, 0);
          return g.getImageData(0, 0, w, h);
        };
        const [p, q] = [px(x), px(y)];
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        const g = c.getContext("2d");
        const out = g.createImageData(w, h);
        let changed = 0;
        for (let i = 0; i < p.data.length; i += 4) {
          const d = Math.max(Math.abs(p.data[i] - q.data[i]), Math.abs(p.data[i + 1] - q.data[i + 1]), Math.abs(p.data[i + 2] - q.data[i + 2]));
          if (d > PIXEL) {
            changed++;
            out.data.set([220, 0, 0, 255], i);
          } else {
            /* the unchanged picture, faded, so the red changes stand out */
            const v = 255 - (255 - p.data[i]) / 4;
            out.data.set([v, v, v, 255], i);
          }
        }
        g.putImageData(out, 0, 0);
        return { changed, total: w * h, diff: changed ? c.toDataURL("image/png").split(",")[1] : null };
      },
      [a.toString("base64"), b.toString("base64"), PIXEL],
    );
  } finally {
    await page.close();
  }
}

/**
 * Takes a screenshot of `page` and compares it with the baseline `name`. Throws if they differ by more than SHARE.
 * Animations are stopped and the text cursor hidden, so the same screen always gives the same picture. One picture
 * pixel per CSS pixel keeps the files small. The version number (#ver) is covered: it changes every release.
 */
export async function matchScreen(page, name, { mask = [] } = {}) {
  await mkdir(OUT_DIR, { recursive: true });
  const shot = await page.screenshot({ animations: "disabled", caret: "hide", scale: "css", mask: ["#ver", ...mask].map((s) => page.locator(s)) });
  await writeFile(join(OUT_DIR, name + ".png"), shot);
  if (process.env.SKIP_SCREENSHOTS) {
    return;
  }
  const base = join(BASE_DIR, name + ".png");
  if (process.env.UPDATE_SCREENSHOTS || !(await exists(base))) {
    await mkdir(BASE_DIR, { recursive: true });
    await writeFile(base, shot);
    console.log(`screenshot ${name}: saved as the baseline for ${process.platform}-${BROWSER}`);
    if (process.env.GITHUB_ACTIONS && !process.env.UPDATE_SCREENSHOTS) {
      /* nothing was compared: say so on the run's page. The picture is in the screenshots artifact; commit it to
         tests/screenshots/ to compare from then on */
      console.log(`::warning::No baseline for screenshot ${name} (${process.platform}-${BROWSER}): take it from the screenshots artifact`);
    }
    return;
  }
  const r = await compare(await readFile(base), shot);
  if (r.size) {
    throw new Error(`screenshot ${name} changed size: ${r.size} (baseline vs now). New one in ${OUT_DIR}`);
  }
  if (r.diff) {
    await writeFile(join(OUT_DIR, name + ".diff.png"), Buffer.from(r.diff, "base64"));
  }
  const share = r.changed / r.total;
  if (share > SHARE) {
    throw new Error(`screenshot ${name}: ${(share * 100).toFixed(2)}% of the screen changed. See ${name}.png and ${name}.diff.png in ${OUT_DIR}; if the change is right, run with UPDATE_SCREENSHOTS=1`);
  }
}
