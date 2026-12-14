/* Makes every app icon in icons/ from the logo: the tilted seal with a bold 學 stamped on a six-colour line (the six
   Taipei Metro lines, R G BL O Y BR), as on the canvas's "Logo C, round 2" board. #logo in index.html is the same seal;
   its 學 is a path (and 管 below is too), so the icons don't depend on a font.
   Live icons: paper tile, green seal, paper 學. Dark favicons (a PWA can't swap its installed icon): the dark line
   colours, lifted green seal, dark 學. Next icons (src/preview.ts): construction-yellow tile, ink seal, yellow 學 and a
   hazard band along the bottom, so the preview app never looks like the live one. Admin icons (the admin panel's own
   installable app, server/src/admin/icons.ts): charcoal tile, metro-blue seal, white 管. The admin Worker has no
   static files, so they are written into that module as base64.
   Tab favicons (64 px) are the small logo: the line with the seal on it and no character, which still reads at 16 px.
   Run: node scripts/icons.mjs (needs Playwright's Chromium). Then bump LIBS in src/sw.ts.
   node scripts/icons.mjs admin: only the admin icons (no LIBS bump: the app doesn't use them).
   node scripts/icons.mjs svg <dir>: writes each icon as an SVG file instead (no browser), to check or convert. */
import { readFile, writeFile, rm, mkdir } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PAPER = "#f6f4ee";
const INK = "#24231f";
const SIX = ["#e3002c", "#008659", "#0070bd", "#f8b61c", "#ffdb00", "#c48c31"];
const SIX_DARK = ["#f0324b", "#16a673", "#2f8fdb", "#f8b61c", "#ffdb00", "#d29c45"];
const HAZ = "#ffd100";
const LIGHT = { tile: PAPER, seal: "#3a7765", glyph: PAPER, six: SIX };
const DARK = { tile: "#131412", seal: "#6fb39c", glyph: "#131412", six: SIX_DARK };
const NEXT = { tile: HAZ, seal: INK, glyph: HAZ, six: SIX, hazard: true };
const ADMIN = { tile: "#2e2d2a", seal: "#0070bd", glyph: "#fff", six: SIX, zi: "管" };
const ONLY_ADMIN = process.argv[2] === "admin";
const SVG_DIR = process.argv[2] === "svg" ? process.argv[3] : "";

/* the logo's 學 path, from index.html; 管 from Noto Sans TC Black (fonts/), drawn the same way */
const html = await readFile(join(ROOT, "index.html"), "utf8");
const XUE = /<symbol id="logo"[^]*?<path fill="var\(--seal-fg\)" transform="[^"]+" d="([^"]+)"/.exec(html)[1];
const GUAN = "M300 32H764V-73H300ZM58 577H941V396H793V470H198V396H58ZM294 439H815V202H294V304H673V337H294ZM302 170H869V-97H724V66H302ZM185 439H333V-97H185ZM410 629 539 655Q555 632 569.5 603.0Q584 574 590 552L454 524Q449 544 436.5 574.0Q424 604 410 629ZM173 800H484V691H173ZM587 800H966V692H587ZM170 865 298 827Q278 778 249.5 729.0Q221 680 188.5 636.5Q156 593 123 561Q113 574 95.5 592.5Q78 611 60.0 630.0Q42 649 28 660Q71 698 109.5 752.5Q148 807 170 865ZM585 865 717 830Q692 769 652.5 711.0Q613 653 570 615Q558 627 538.5 643.5Q519 660 499.0 676.0Q479 692 463 701Q502 731 534.5 775.0Q567 819 585 865ZM233 656 318 732Q343 714 370.5 690.0Q398 666 414 647L324 563Q311 583 284.0 609.5Q257 636 233 656ZM669 655 761 732Q790 713 824.5 686.0Q859 659 878 637L781 552Q765 574 731.5 603.5Q698 633 669 655Z";
/* a character on the seal: font units (1000 a side, y up) scaled k about the seal's centre */
const zi = (c, k) => c.zi === "管"
  ? `<path fill="${c.glyph}" transform="translate(50 50) scale(${k} -${k}) translate(-497 -384)" d="${GUAN}"/>`
  : `<path fill="${c.glyph}" transform="translate(50 50) scale(${k} -${k}) translate(-498 -378.5)" d="${XUE}"/>`;
/* six equal stripes across the tile, past its edges so they still reach them when the drawing is scaled */
const six = (c, y, h) => c.six.map((f, i) => `<rect x="-60" y="${y + h * i}" width="220" height="${h + .05}" fill="${f}"/>`).join("");

/* app icon (100-unit tile): the line through the middle, the big seal turned -6° on it with a thin inner ring */
const seal = (c) => `<g transform="rotate(-6 50 50)"><rect x="17" y="17" width="66" height="66" rx="12" fill="${c.seal}"/>`
  + `<rect x="21.5" y="21.5" width="57" height="57" rx="8.5" fill="none" stroke="${c.glyph}" stroke-width="1.2"/>${zi(c, .05)}</g>`;
/* small logo: a thicker line, a smaller seal with a ring and no character */
const small = (c) => six(c, 35, 5) + `<g transform="rotate(-6 50 50)"><rect x="26" y="26" width="48" height="48" rx="9" fill="${c.seal}"/>`
  + `<rect x="33" y="33" width="34" height="34" rx="5" fill="none" stroke="${c.glyph}" stroke-width="3.5"/></g>`;
/* scaled about the tile's centre */
const at = (k, inner) => `<g transform="translate(50 50) scale(${k}) translate(-50 -50)">${inner}</g>`;
/* Next: a black and yellow hazard band along the bottom, edge to edge */
const hazard = `<defs><pattern id="hz" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="14" height="14" fill="${HAZ}"/><rect width="7" height="14" fill="${INK}"/></pattern></defs>`
  + `<rect x="-10" y="90" width="120" height="20" fill="url(#hz)"/>`;

/* kind: "tile" fills the square (launchers and iOS round it), "round" is a rounded tile (favicons), "small" is the
   small logo on a clear background (tab favicons), "small-round" the same on a rounded tile */
function svgFor(kind, c, k = 1) {
  if (kind === "small") {
    return `<g transform="translate(50 50) scale(1.3) translate(-50 -50)">${small(c)}</g>`;
  }
  const inner = six(c, 39.8, 3.4) + at(k, seal(c)) + (c.hazard ? hazard : "");
  const tile = kind === "small-round" ? small(c) : inner;
  if (kind === "round" || kind === "small-round") {
    return `<defs><clipPath id="cl"><rect width="100" height="100" rx="22"/></clipPath></defs><g clip-path="url(#cl)"><rect width="100" height="100" fill="${c.tile}"/>${tile}</g>`;
  }
  return `<rect width="100" height="100" fill="${c.tile}"/>${inner}`;
}

/* file, size, kind, colours, scale */
const ICONS = [
  ["icon-192.png", 192, "tile", LIGHT],
  ["icon-512.png", 512, "tile", LIGHT],
  // maskable: launchers crop to a circle of 80%; the turned seal's corners stay inside it, the line still runs edge to edge
  ["icon-maskable-512.png", 512, "tile", LIGHT, .84],
  ["apple-touch-icon.png", 180, "tile", LIGHT],
  ["favicon-64.png", 64, "small", LIGHT],
  ["favicon-192.png", 192, "round", LIGHT],
  ["favicon-64-dark.png", 64, "small", DARK],
  ["favicon-192-dark.png", 192, "round", DARK],
  ["next-icon-192.png", 192, "tile", NEXT],
  ["next-icon-512.png", 512, "tile", NEXT],
  ["next-icon-maskable-512.png", 512, "tile", NEXT, .84],
  ["next-apple-touch-icon.png", 180, "tile", NEXT],
  // the Next favicons keep the yellow tile, so the preview's tab never looks like the live one's
  ["next-favicon-64.png", 64, "small-round", NEXT],
  ["next-favicon-192.png", 192, "round", NEXT],
];
/* the admin app: name (key in icons.ts), size, kind, colours, scale */
const ADMIN_ICONS = [
  ["icon192", 192, "tile", ADMIN],
  ["icon512", 512, "tile", ADMIN],
  ["maskable512", 512, "tile", ADMIN, .84],
  ["apple180", 180, "tile", ADMIN],
  ["favicon64", 64, "small-round", ADMIN],
];

const svgOf = (size, kind, col, k) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">${svgFor(kind, col, k)}</svg>`;
if (SVG_DIR) {
  await mkdir(SVG_DIR, { recursive: true });
  for (const [file, size, kind, col, k] of [...ICONS, ...ADMIN_ICONS.map(([n, ...r]) => ["admin-" + n + ".png", ...r])]) {
    await writeFile(join(SVG_DIR, file.replace(/\.png$/, ".svg")), svgOf(size, kind, col, k));
  }
  process.exit(0);
}
const { chromium } = await import("playwright");

const page = `<!doctype html><html><head><link rel="stylesheet" href="fonts/fonts.css">
<style>html,body{margin:0;background:transparent}</style></head><body><div id="out"></div></body></html>`;

const tmp = join(ROOT, "icons-tmp.html");
await writeFile(tmp, page);
const browser = await chromium.launch();
try {
  const p = await browser.newPage();
  await p.goto(pathToFileURL(tmp).href);
  const shot = async (size, kind, col, k) => {
    const svg = svgOf(size, kind, col, k);
    await p.evaluate((h) => {
      document.getElementById("out").innerHTML = h;
    }, svg);
    await p.evaluate(() => document.fonts.ready);
    const el = await p.$("#out > svg");
    return el.screenshot({ omitBackground: true });
  };
  if (!ONLY_ADMIN) {
    for (const [file, size, kind, col, k] of ICONS) {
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
