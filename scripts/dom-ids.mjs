/* Makes src/dom-ids.d.ts from index.html: every element id with its element type, so $("go") is known to be a
   button and $("n") an input, and a mistyped id fails the typecheck instead of failing on someone's phone.
   Ids made by scripts at run time (in innerHTML) aren't in index.html: $() still takes them, typed HTMLElement | null.

   npm run typecheck runs this first; npm test checks the file is up to date. */
import { readFile, writeFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const OUT = "src/dom-ids.d.ts";

/* SVG elements are looked up by id too (the icon symbols and the ink filter) */
const SVG = new Set(["svg", "symbol", "filter", "use", "path", "g", "circle", "rect", "text", "defs"]);

export function domIds(html) {
  const ids = new Map();
  for (const m of html.matchAll(/<([a-zA-Z][a-zA-Z0-9]*)\b[^>]*?\sid="([^"]+)"/g)) {
    const tag = m[1].toLowerCase();
    const id = m[2];
    if (ids.has(id)) {
      throw new Error(`index.html: the id "${id}" is used twice`);
    }
    ids.set(id, SVG.has(tag) ? `SVGElementTagNameMap["${tag}"]` : `HTMLElementTagNameMap["${tag}"]`);
  }
  return ids;
}

export function render(ids) {
  const lines = [...ids].map(([id, t]) => `  ${JSON.stringify(id)}: ${t};`);
  return "/* Made from index.html by scripts/dom-ids.mjs (npm run typecheck): don't edit it by hand.\n"
    + "   Every element id in the page, with its type, for $() in core.ts. */\n"
    + "interface DomIds {\n" + lines.join("\n") + "\n}\n";
}

export async function build() {
  return render(domIds(await readFile(join(ROOT, "index.html"), "utf8")));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  await writeFile(join(ROOT, OUT), await build());
  console.log(`wrote ${OUT}`);
}
