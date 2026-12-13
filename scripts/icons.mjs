/* Makes every app icon in icons/ from one drawing: the home header's 學 seal (B18).
   The glyph is centered by its ink box, not the font's baseline, so it sits in the middle of the seal.
   Light icons: cream tile, red ink. Dark ones (favicons only; a PWA can't swap its installed icon): dark tile.
   Preview icons (next-*, src/preview.ts): gold ink on the dark tile, with "NEXT" under the seal, so the preview
   app never looks like the live one on a Home Screen.
   Run: node scripts/icons.mjs (needs Playwright's Chromium). Then bump LIBS in src/sw.ts. */
import { chromium } from "playwright";
import { writeFile, rm } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const LIGHT = { tile: "#ede5d5", ink: "#b4271d" };
const DARK = { tile: "#12100e", ink: "#d9483c" };
const NEXT = { tile: "#12100e", ink: "#d4ae55" };

/* file, size, colours, seal size as a share of the tile, whether the tile is filled, "NEXT" label's centre line as
   a share of the tile (none: no label) */
const ICONS = [
  ["icon-192.png", 192, LIGHT, .66, true],
  ["icon-512.png", 512, LIGHT, .66, true],
  // maskable: launchers crop to a circle of 80%; the turned seal's corners must stay inside it
  ["icon-maskable-512.png", 512, LIGHT, .5, true],
  ["apple-touch-icon.png", 180, LIGHT, .66, true],
  ["favicon-64.png", 64, LIGHT, .86, false],
  ["favicon-192.png", 192, LIGHT, .86, false],
  ["favicon-64-dark.png", 64, DARK, .86, false],
  ["favicon-192-dark.png", 192, DARK, .86, false],
  ["next-icon-192.png", 192, NEXT, .56, true, .86],
  ["next-icon-512.png", 512, NEXT, .56, true, .86],
  // the label stays inside the maskable 80% circle
  ["next-icon-maskable-512.png", 512, NEXT, .42, true, .74],
  ["next-apple-touch-icon.png", 180, NEXT, .56, true, .86],
  ["next-favicon-64.png", 64, NEXT, .86, false],
  ["next-favicon-192.png", 192, NEXT, .86, false],
];

const page = `<!doctype html><html><head><link rel="stylesheet" href="fonts/fonts.css">
<style>html,body{margin:0;background:transparent}</style></head><body>
<svg width="0" height="0" style="position:absolute"><filter id="ink" x="-8%" y="-8%" width="116%" height="116%"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="2" seed="3" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="1.8" result="d"/><feTurbulence type="fractalNoise" baseFrequency=".32" numOctaves="2" seed="11" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -1.5 1.75" result="m"/><feComposite in="d" in2="m" operator="in"/></filter></svg>
<div id="out"></div></body></html>`;

const tmp = join(ROOT, "icons-tmp.html");
await writeFile(tmp, page);
const browser = await chromium.launch();
try {
  const p = await browser.newPage();
  await p.goto(pathToFileURL(tmp).href);
  await p.evaluate(() => document.fonts.load('700 100px "Noto Serif TC"', "學"));
  await p.evaluate(() => document.fonts.load('700 100px "Source Sans 3"', "NEXT"));
  // the glyph's ink box at 100px, from the font itself: used to center it exactly
  const box = await p.evaluate(() => {
    const c = document.createElement("canvas").getContext("2d");
    c.font = '700 100px "Noto Serif TC"';
    const m = c.measureText("學");
    return { l: m.actualBoundingBoxLeft, r: m.actualBoundingBoxRight, a: m.actualBoundingBoxAscent, d: m.actualBoundingBoxDescent };
  });
  for (const [file, size, col, share, filled, label] of ICONS) {
    /* drawn on a 104-unit seal like .seal.lg: 5-unit outer border, inner border 10 in, glyph 58 */
    const s = 104;
    const fs = 58;
    const k = fs / 100;
    const gx = s / 2 - ((box.r - box.l) / 2) * k;
    const gy = s / 2 + ((box.a - box.d) / 2) * k;
    const scale = (size * share) / s;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
${filled ? `<rect width="${size}" height="${size}" fill="${col.tile}"/>` : ""}
<g transform="translate(${size / 2} ${label ? size * (label - share / 2 - .1) : size / 2}) rotate(-6) scale(${scale}) translate(${-s / 2} ${-s / 2})" fill="none" stroke="${col.ink}">
${filled ? "" : `<rect x="2.5" y="2.5" width="${s - 5}" height="${s - 5}" rx="10" fill="${col.tile}" stroke="none"/>`}
<rect x="2.5" y="2.5" width="${s - 5}" height="${s - 5}" rx="10" stroke-width="5" filter="url(#ink)"/>
<rect x="10" y="10" width="${s - 20}" height="${s - 20}" rx="3" stroke-width="2" filter="url(#ink)"/>
<text x="${gx}" y="${gy}" fill="${col.ink}" stroke="none" font-family="Noto Serif TC" font-weight="700" font-size="${fs}">學</text>
</g>
${label ? `<text x="${size / 2}" y="${size * label}" text-anchor="middle" dominant-baseline="central" fill="${col.ink}" font-family="Source Sans 3" font-weight="700" font-size="${size * .13}" letter-spacing="${size * .02}">NEXT</text>` : ""}
</svg>`;
    await p.evaluate((h) => {
      document.getElementById("out").innerHTML = h;
    }, svg);
    await p.evaluate(() => document.fonts.ready);
    const el = await p.$("#out > svg");
    await writeFile(join(ROOT, "icons", file), await el.screenshot({ omitBackground: true }));
    console.log("icons/" + file);
  }
} finally {
  await browser.close();
  await rm(tmp);
}
