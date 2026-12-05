/* Writes decks/index.json: the name and size of each book in decks/. The site publishes it beside the books, and the
   app reads it to list them, instead of GitHub's API (60 requests an hour for each network address, often used up).
   Run with `npm run deck-index` after adding, removing or changing a book; `npm test` fails until you do. */
import { readdir, stat, writeFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DIR = join(ROOT, "decks");
/* the same kinds of file the app can import (DECK_FILE in js/deck-install.js) */
const DECK_FILE = /\.(apkg|colpkg|txt|csv|tsv)$/i;

export async function deckIndex() {
  const names = (await readdir(DIR)).filter(n => DECK_FILE.test(n)).sort();
  const out = [];
  for (const name of names) {
    out.push({ name, size: (await stat(join(DIR, name))).size });
  }
  return JSON.stringify(out, null, 1) + "\n";
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await writeFile(join(DIR, "index.json"), await deckIndex());
  console.log("wrote decks/index.json");
}
