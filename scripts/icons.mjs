/* Makes every app icon in icons/ from the logo: the tilted green seal with a bold 學 (#logo in index.html, the same
   drawing the app shows in its header; its 學 is a path, so the icons don't depend on a font for it).
   Live icons: paper tile, 柳綠 seal, paper 學, the seal at 120% so the tile isn't mostly empty. Dark favicons (a PWA
   can't swap its installed icon): lifted green seal, dark 學. Next icons (src/preview.ts): ink tile, paper seal with an
   ink 學, and a hatched 試營運 ("trial run") band at the bottom, so the preview app never looks like the live one.
   Admin icons (the admin panel's own installable app, server/src/admin/icons.ts): red tile, paper seal, red 管, seal at
   120%, as on the canvas's "Three apps" board. The admin Worker has no static files, so they are written into that
   module as base64.
   Run: node scripts/icons.mjs (needs Playwright's Chromium). Then bump LIBS in src/sw.ts.
   node scripts/icons.mjs admin: only the admin icons (no LIBS bump: the app doesn't use them). */
import { chromium } from "playwright";
import { readFile, writeFile, rm } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PAPER = "#f6f4ee";
const INK = "#24231f";
const LIGHT = { tile: PAPER, seal: "#3a7765", glyph: PAPER };
const DARK = { tile: "#131412", seal: "#6fb39c", glyph: "#131412" };
const NEXT = { tile: INK, seal: PAPER, glyph: INK };
const ADMIN = { tile: "#b23a2c", seal: PAPER, glyph: "#b23a2c", zi: "管" };
const ONLY_ADMIN = process.argv[2] === "admin";

/* the logo's 學 path, from index.html */
const html = await readFile(join(ROOT, "index.html"), "utf8");
const glyph = /<symbol id="logo"[^]*?<path fill="var\(--seal-fg\)" (transform="[^"]+" d="[^"]+")/.exec(html)[1];

/* drawn on a 100-unit tile, as on the canvas's "Logo: green seal" board: the seal turned -6°, nudged up by dy */
/* c.zi: another character, set in Noto Sans TC 900 from fonts/ (as on the canvas) instead of the logo's 學 path */
const seal = (c, dy = 0) => `<g transform="translate(0 ${dy}) rotate(-6 50 50)"><rect x="19" y="19" width="62" height="62" rx="12" fill="${c.seal}"/>`
  + `<rect x="24.5" y="24.5" width="51" height="51" rx="8" fill="none" stroke="${c.glyph}" stroke-width="1.6"/>`
  + (c.zi ? `<text x="50" y="62" text-anchor="middle" font-family="Noto Sans TC" font-weight="900" font-size="34" fill="${c.glyph}">${c.zi}</text>` : `<path fill="${c.glyph}" ${glyph}/>`)
  + `</g>`;
/* scaled about the tile's centre */
const at = (k, inner) => `<g transform="translate(50 50) scale(${k}) translate(-50 -50)">${inner}</g>`;
/* Next: a hatched band along the bottom (run past the edges, so it still reaches them when scaled down) and an ink
   pill reading 試營運 */
const band = `<defs><pattern id="hz" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="10" fill="${PAPER}"/></pattern></defs>`
  + `<rect x="-100" y="82" width="300" height="100" fill="url(#hz)"/><rect x="26" y="80" width="48" height="15" rx="7.5" fill="${INK}"/>`
  + `<text x="50" y="91.5" text-anchor="middle" font-family="Noto Sans TC" font-weight="900" font-size="9" fill="${PAPER}">試營運</text>`;

/* kind: "tile" fills the square (launchers and iOS round it), "round" is a rounded tile (favicons), "bare" is the
   seal alone on a clear background (favicons) */
function svgFor(kind, c, k) {
  if (kind === "bare") {
    return at(1.34, seal(c));
  }
  const next = c === NEXT;
  const inner = at(k, next ? seal(c, -6) + band : seal(c));
  if (kind === "round") {
    return `<defs><clipPath id="cl"><rect width="100" height="100" rx="22"/></clipPath></defs><g clip-path="url(#cl)"><rect width="100" height="100" fill="${c.tile}"/>${inner}</g>`;
  }
  return `<rect width="100" height="100" fill="${c.tile}"/>${inner}`;
}

/* file, size, kind, colours, scale */
const ICONS = [
  ["icon-192.png", 192, "tile", LIGHT, 1.2],
  ["icon-512.png", 512, "tile", LIGHT, 1.2],
  // maskable: launchers crop to a circle of 80%; the turned seal's corners stay inside it
  ["icon-maskable-512.png", 512, "tile", LIGHT, .95],
  ["apple-touch-icon.png", 180, "tile", LIGHT, 1.2],
  ["favicon-64.png", 64, "bare", LIGHT],
  ["favicon-192.png", 192, "bare", LIGHT],
  ["favicon-64-dark.png", 64, "bare", DARK],
  ["favicon-192-dark.png", 192, "bare", DARK],
  ["next-icon-192.png", 192, "tile", NEXT, 1],
  ["next-icon-512.png", 512, "tile", NEXT, 1],
  // the seal and the 試營運 pill shrink into the maskable 80% circle; the band still runs edge to edge
  ["next-icon-maskable-512.png", 512, "tile", NEXT, .76],
  ["next-apple-touch-icon.png", 180, "tile", NEXT, 1],
  // the Next favicons keep the ink tile: a paper seal alone would vanish on a light tab bar
  ["next-favicon-64.png", 64, "round", NEXT, 1],
  ["next-favicon-192.png", 192, "round", NEXT, 1],
];
/* the admin app: name (key in icons.ts), size, kind, colours, scale */
const ADMIN_ICONS = [
  ["icon192", 192, "tile", ADMIN, 1.2],
  ["icon512", 512, "tile", ADMIN, 1.2],
  ["maskable512", 512, "tile", ADMIN, .95],
  ["apple180", 180, "tile", ADMIN, 1.2],
  ["favicon64", 64, "round", ADMIN, 1.2],
];

const page = `<!doctype html><html><head><link rel="stylesheet" href="fonts/fonts.css">
<style>html,body{margin:0;background:transparent}</style></head><body><div id="out"></div></body></html>`;

const tmp = join(ROOT, "icons-tmp.html");
await writeFile(tmp, page);
const browser = await chromium.launch();
try {
  const p = await browser.newPage();
  await p.goto(pathToFileURL(tmp).href);
  await p.evaluate(() => document.fonts.load('900 100px "Noto Sans TC"', "試營運管"));
  const shot = async (size, kind, col, k) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">${svgFor(kind, col, k)}</svg>`;
    await p.evaluate((h) => {
      document.getElementById("out").innerHTML = h;
    }, svg);
    await p.evaluate(() => document.fonts.ready);
    const el = await p.$("#out > svg");
    return el.screenshot({ omitBackground: true });
  };
  if (!ONLY_ADMIN) {
    for (const [file, size, kind, col, k = 1] of ICONS) {
      await writeFile(join(ROOT, "icons", file), await shot(size, kind, col, k));
      console.log("icons/" + file);
    }
  }
  let mod = "/* The admin app's icons as base64 PNG, made by scripts/icons.mjs (node scripts/icons.mjs admin). Don't edit. */\n";
  for (const [name, size, kind, col, k] of ADMIN_ICONS) {
    mod += `export const ${name} = "${(await shot(size, kind, col, k)).toString("base64")}";\n`;
  }
  await writeFile(join(ROOT, "server", "src", "admin", "icons.ts"), mod);
  console.log("server/src/admin/icons.ts");
} finally {
  await browser.close();
  await rm(tmp);
}
