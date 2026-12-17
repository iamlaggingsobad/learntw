/* Makes every app icon in icons/ from the logo (N2, picked 2026-12-15): the two S shapes of the Taipei Metro mark drawn as
   three thin lines each (top edge, middle, bottom edge, meeting at the tips), warm S in brown, red and orange, cool S in
   yellow, green and blue, with a big upright seal and its 站 over the middle (學 until the 站臺 rename, 2026-12-17).
   The header logo (#logo in index.html) is the wider, flatter take (W1) of the same shapes with squared-off ends and a
   bigger 站 tile (2026-12-17). Line paths come from the logo concepts page
   (straight runs and one quadratic per corner; the icons' middle lines are simplified polylines), so no font or
   browser maths is needed. 站 is the path from #logo, so the icons don't depend on a font.
   Live icons: paper tile, ink seal, paper 站. Dark favicons (a PWA can't swap its installed icon): dark tile, cream
   seal, dark 站. Next icons (src/preview.ts): construction-yellow tile, ink seal, yellow 站 and a hazard band along the
   bottom, so the preview app never looks like the live one. Admin icons (the admin panel's own installable app,
   server/src/admin/icons.ts): charcoal tile, metro-blue seal, white 管. The admin Worker has no static files, so they
   are written into that module as base64.
   Run: node scripts/icons.mjs (needs Playwright's Chromium). The service worker's LIBS cache is named for the icons' contents, so a new set is fetched by itself.
   node scripts/icons.mjs admin: only the admin icons (the app doesn't use them).
   node scripts/icons.mjs svg <dir>: writes each icon as an SVG file instead (no browser), to check or convert. */
import { readFile, writeFile, rm, mkdir } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PAPER = "#f6f4ee";
const INK = "#24231f";
const SIX = ["#e3002c", "#008659", "#0070bd", "#f8b61c", "#ffdb00", "#c48c31"];
const HAZ = "#ffd100";
const LIGHT = { tile: PAPER, seal: INK, glyph: PAPER, six: SIX };
const DARK = { tile: "#131412", seal: "#f3efe4", glyph: "#131412", six: SIX };
const NEXT = { tile: HAZ, seal: INK, glyph: HAZ, six: SIX, hazard: true };
const ADMIN = { tile: "#2e2d2a", seal: "#0070bd", glyph: "#fff", six: SIX, zi: "管" };
const ONLY_ADMIN = process.argv[2] === "admin";
const SVG_DIR = process.argv[2] === "svg" ? process.argv[3] : "";

/* the logo tile's 站 path (Noto Sans TC Black), from index.html; 管 from Noto Sans TC Black (fonts/), drawn the same way */
const html = await readFile(join(ROOT, "index.html"), "utf8");
const ZHAN = /<symbol id="logo"[^]*?<path fill="var\(--seal-fg\)" transform="[^"]+" d="([^"]+)"/.exec(html)[1];
const GUAN = "M300 32H764V-73H300ZM58 577H941V396H793V470H198V396H58ZM294 439H815V202H294V304H673V337H294ZM302 170H869V-97H724V66H302ZM185 439H333V-97H185ZM410 629 539 655Q555 632 569.5 603.0Q584 574 590 552L454 524Q449 544 436.5 574.0Q424 604 410 629ZM173 800H484V691H173ZM587 800H966V692H587ZM170 865 298 827Q278 778 249.5 729.0Q221 680 188.5 636.5Q156 593 123 561Q113 574 95.5 592.5Q78 611 60.0 630.0Q42 649 28 660Q71 698 109.5 752.5Q148 807 170 865ZM585 865 717 830Q692 769 652.5 711.0Q613 653 570 615Q558 627 538.5 643.5Q519 660 499.0 676.0Q479 692 463 701Q502 731 534.5 775.0Q567 819 585 865ZM233 656 318 732Q343 714 370.5 690.0Q398 666 414 647L324 563Q311 583 284.0 609.5Q257 636 233 656ZM669 655 761 732Q790 713 824.5 686.0Q859 659 878 637L781 552Q765 574 731.5 603.5Q698 633 669 655Z";
/* a character on the seal: font units (1000 a side, y up) scaled k about the seal's centre */
const zi = (c, k) => c.zi === "管"
  ? `<path fill="${c.glyph}" transform="translate(50 50) scale(${k} -${k}) translate(-497 -384)" d="${GUAN}"/>`
  : `<path fill="${c.glyph}" transform="translate(50 50) scale(${k} -${k}) translate(-504.5 -381)" d="${ZHAN}"/>`;
/* the six lines on the 100-unit tile: warm S (brown, red, orange), then cool S (yellow, green, blue) */
const LINES = ["M1,54.81L9.04,48.29Q12.62,45.39 17.23,45.39L17.23,45.39Q21.84,45.39 25.23,42.26L38.86,29.69Q42.69,26.15 47.9,26.09L76.55,25.75", "M1,54.81 L10.65,51.42 L12.75,50.81 L14.39,50.47 L16.08,50.24 L17.49,50.13 L20.63,50.04 L21.76,49.93 L23.16,49.72 L24.52,49.42 L25.84,49.05 L27.36,48.51 L28.84,47.88 L30.31,47.14 L31.52,46.43 L32.69,45.64 L34.04,44.6 L35.32,43.46 L42.13,36.96 L44.09,35.31 L45.23,34.49 L46.64,33.59 L48.09,32.81 L49.33,32.26 L50.37,31.91 L51.7,31.55 L52.79,31.31 L54.19,31.09 L56.46,30.9 L60.45,30.86 L61.88,30.8 L63.85,30.58 L65.5,30.25 L67.09,29.8 L68.61,29.25 L76.55,25.75", "M1,54.81L29.46,54.81Q34.67,54.81 38.37,51.14L50.2,39.44Q53.91,35.77 59.12,35.77L61.92,35.77Q67.13,35.77 70.7,31.97L76.55,25.75", "M23.45,74.25L31.49,67.73Q35.07,64.83 39.68,64.83L39.68,64.83Q44.29,64.83 47.68,61.7L61.3,49.13Q65.13,45.59 70.34,45.53L99,45.19", "M23.45,74.25 L33.09,70.86 L35.2,70.25 L36.84,69.91 L38.52,69.68 L39.94,69.57 L43.08,69.48 L44.21,69.37 L45.6,69.16 L46.96,68.86 L48.28,68.48 L49.8,67.95 L51.29,67.32 L52.76,66.58 L53.96,65.87 L55.13,65.08 L56.48,64.04 L57.76,62.9 L64.58,56.4 L66.53,54.75 L67.68,53.93 L69.09,53.03 L70.53,52.25 L71.78,51.7 L72.81,51.35 L74.14,50.99 L75.24,50.75 L76.63,50.53 L78.9,50.34 L82.9,50.3 L84.32,50.24 L86.3,50.01 L87.95,49.69 L89.54,49.24 L91.06,48.69 L99,45.19", "M23.45,74.25L51.9,74.25Q57.11,74.25 60.82,70.58L72.65,58.88Q76.35,55.21 81.56,55.21L84.37,55.21Q89.58,55.21 93.15,51.41L99,45.19"];
const ORDER = [5, 0, 3, 4, 1, 2]; // indexes into SIX (R G BL O Y BR)
const lines = (c) => LINES.map((d, i) => `<path d="${d}" fill="none" stroke="${c.six[ORDER[i]]}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`).join("");
/* the upright seal, 46 units, with a thin inner ring and its character */
const seal = (c) => `<rect x="27" y="27" width="46" height="46" rx="9.2" fill="${c.seal}"/>`
  + `<rect x="30.45" y="30.45" width="39.1" height="39.1" rx="6.44" fill="none" stroke="${c.glyph}" stroke-width="1.61"/>${zi(c, .03312)}`;
/* scaled about the tile's centre */
const at = (k, inner) => `<g transform="translate(50 50) scale(${k}) translate(-50 -50)">${inner}</g>`;
/* Next: a black and yellow hazard band along the bottom, edge to edge */
const hazard = `<defs><pattern id="hz" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="14" height="14" fill="${HAZ}"/><rect width="7" height="14" fill="${INK}"/></pattern></defs>`
  + `<rect x="-10" y="90" width="120" height="20" fill="url(#hz)"/>`;

/* kind: "tile" fills the square (launchers and iOS round it), "round" is a rounded tile (favicons, also at 64 px) */
function svgFor(kind, c, k = 1) {
  const inner = at(k, lines(c) + seal(c)) + (c.hazard ? hazard : "");
  if (kind === "round") {
    return `<defs><clipPath id="cl"><rect width="100" height="100" rx="22"/></clipPath></defs><g clip-path="url(#cl)"><rect width="100" height="100" fill="${c.tile}"/>${inner}</g>`;
  }
  return `<rect width="100" height="100" fill="${c.tile}"/>${inner}`;
}

/* file, size, kind, colours, scale */
const ICONS = [
  ["icon-192.png", 192, "tile", LIGHT],
  ["icon-512.png", 512, "tile", LIGHT],
  // maskable: launchers crop to a circle of 80%; at 80% the line tips stay inside it
  ["icon-maskable-512.png", 512, "tile", LIGHT, .8],
  ["apple-touch-icon.png", 180, "tile", LIGHT],
  ["favicon-64.png", 64, "round", LIGHT],
  ["favicon-192.png", 192, "round", LIGHT],
  ["favicon-64-dark.png", 64, "round", DARK],
  ["favicon-192-dark.png", 192, "round", DARK],
  ["next-icon-192.png", 192, "tile", NEXT],
  ["next-icon-512.png", 512, "tile", NEXT],
  ["next-icon-maskable-512.png", 512, "tile", NEXT, .8],
  ["next-apple-touch-icon.png", 180, "tile", NEXT],
  ["next-favicon-64.png", 64, "round", NEXT],
  ["next-favicon-192.png", 192, "round", NEXT],
];
/* the admin app: name (key in icons.ts), size, kind, colours, scale */
const ADMIN_ICONS = [
  ["icon192", 192, "tile", ADMIN],
  ["icon512", 512, "tile", ADMIN],
  ["maskable512", 512, "tile", ADMIN, .8],
  ["apple180", 180, "tile", ADMIN],
  ["favicon64", 64, "round", ADMIN],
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
