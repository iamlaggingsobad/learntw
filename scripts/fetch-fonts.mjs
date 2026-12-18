/* Downloads the app's web fonts from Google Fonts into fonts/, so the app never calls Google at run time.
   Noto Sans TC comes only in 700 to 900: it is the bold display hanzi (logo seal, station names, the word on the card).
   Run it again only to update the fonts: `npm run fonts`. Then bump FONTS in sw.js.

   Google splits each font into slices by character range (unicode-range). We keep every slice and the same ranges, so
   the browser still downloads only the slices a page uses: a few for Latin and pinyin, more for hanzi as you study. */
import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "fonts");
const FILES = join(OUT, "files");
const CSS_URL = "https://fonts.googleapis.com/css2?family=Source+Sans+3:wght@400..700&family=Noto+Sans+TC:wght@700..900&family=Noto+Serif+TC:wght@400..700&family=Source+Serif+4:opsz,wght@8..60,400..700&display=swap";
/* Google picks the font format from the browser: a current Chrome gets woff2 with variable weights */
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const LICENCES = ["sourcesans3", "sourceserif4", "notoseriftc", "notosanstc"];

async function get(url, type) {
  const r = await fetch(url, { headers: { "User-Agent": UA } });
  if (!r.ok) {
    throw new Error(url + " answered " + r.status);
  }
  return type === "text" ? r.text() : Buffer.from(await r.arrayBuffer());
}

const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

async function main() {
  const css = await get(CSS_URL, "text");
  await rm(FILES, { recursive: true, force: true });
  await mkdir(FILES, { recursive: true });
  /* each rule is "/* subset *\/ @font-face { ... }" for the Latin fonts, and a bare "@font-face { ... }" for hanzi */
  const rules = [...css.matchAll(/(?:\/\*\s*([^*]+?)\s*\*\/\s*)?@font-face\s*\{([^}]*)\}/g)];
  const count = {};
  let out = "/* Zhàntái web fonts, self-hosted. Made by scripts/fetch-fonts.mjs from Google Fonts: don't edit by hand.\n"
    + "   Source Sans 3, Source Serif 4, Noto Serif TC and Noto Sans TC (700 to 900 only: station names, seals) are under the SIL Open Font License 1.1 (fonts/OFL.txt). */\n";
  for (const [, subset, body] of rules) {
    const family = /font-family:\s*'([^']+)'/.exec(body)[1];
    const url = /url\(([^)]+)\)/.exec(body)[1];
    const base = slug(family);
    count[base] = (count[base] || 0) + 1;
    const name = base + "-" + (subset ? slug(subset) : String(count[base] - 1).padStart(3, "0")) + ".woff2";
    await writeFile(join(FILES, name), await get(url));
    out += "@font-face{" + body.trim().replace(/\s*\n\s*/g, "").replace(url, "files/" + name) + "}\n";
  }
  await writeFile(join(OUT, "fonts.css"), out);
  let ofl = "";
  for (const f of LICENCES) {
    ofl += "==== " + f + " ====\n\n" + await get("https://raw.githubusercontent.com/google/fonts/main/ofl/" + f + "/OFL.txt", "text") + "\n";
  }
  await writeFile(join(OUT, "OFL.txt"), ofl);
  const n = (await readdir(FILES)).length;
  console.log("fonts/: " + n + " font files, fonts.css, OFL.txt");
}

main().catch(e => {
  console.error(e.message);
  process.exit(1);
});
