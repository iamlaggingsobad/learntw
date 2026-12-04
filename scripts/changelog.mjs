/* Makes js/changelog.js, the app's "What's new", from CHANGELOG.md.
   CHANGELOG.md stays the one place to write release notes; the app gets a plain script (no fetch, so it works
   offline like every other file). Only lines meant for people using the app are kept: a line that starts with a
   commit type for work behind the scenes (`ci:`, `test:`, `chore:`, `refactor:`, `docs:`, `build:`) or with
   `Internal:` is left out, and so is the summary of the versions before 1.0.0.

   npm run changelog            writes js/changelog.js
   npm run changelog -- --check fails if js/changelog.js is out of date (npm test checks this too) */
import { readFile, writeFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const OUT = "js/changelog.js";

/* a line for the people working on the app, not for the people using it */
const INTERNAL = /^(ci|tests?|chore|refactor|docs|build|internal)\s*(\([^)]*\))?\s*:/i;

/* Markdown to plain text: `code`, **bold**, _italic_ and [links](url) keep only their words; "don't" gets the app's
   curly apostrophe */
export function plain(s) {
  return s
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/(^|\W)_([^_]+)_(?=\W|$)/g, "$1$2")
    .replace(/(\w)'(?=\w)/g, "$1’")
    .replace(/\s+/g, " ")
    .trim();
}

/* CHANGELOG.md → [{ v: "v1.2.3", d: "2026-12-04", s: [["Added", ["line", …]], …] }, …], newest first */
export function parseChangelog(md) {
  const lines = md.replace(/\r\n?/g, "\n").split("\n");
  const out = [];
  let rel = null;
  let cat = null;
  let item = null;
  const endItem = () => {
    if (item != null && cat) {
      const t = plain(item);
      if (t && !INTERNAL.test(t)) {
        cat[1].push(t);
      }
    }
    item = null;
  };
  const endRelease = () => {
    endItem();
    if (rel) {
      rel.s = rel.s.filter((c) => c[1].length);
      out.push(rel);
    }
    rel = null;
    cat = null;
  };
  for (const line of lines) {
    const h2 = /^## (.*)$/.exec(line);
    if (h2) {
      endRelease();
      const m = /^(v\d+\.\d+\.\d+)\s*·\s*(\d{4}-\d{2}-\d{2})?/.exec(h2[1].trim());
      if (m) {
        rel = { v: m[1], d: m[2] || "", s: [] };
      }
      continue;
    }
    if (!rel) {
      continue;
    }
    const h3 = /^### (.*)$/.exec(line);
    if (h3) {
      endItem();
      cat = [h3[1].trim(), []];
      rel.s.push(cat);
      continue;
    }
    const li = /^\s*[-*] (.*)$/.exec(line);
    if (li) {
      endItem();
      item = li[1];
      continue;
    }
    /* a list item that runs over several lines */
    if (item != null && /^\s+\S/.test(line)) {
      item += " " + line.trim();
      continue;
    }
    endItem();
  }
  endRelease();
  return out;
}

export function renderChangelog(list) {
  return "/* LearnTW · What's new: every version's changes, newest first, for the note after an update and Settings.\n"
    + "   Made from CHANGELOG.md by `npm run changelog`: don't edit it by hand. */\n"
    + "const CHANGES = " + JSON.stringify(list, null, 2) + ";\n";
}

export async function build() {
  return renderChangelog(parseChangelog(await readFile(join(ROOT, "CHANGELOG.md"), "utf8")));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const js = await build();
  if (process.argv.includes("--check")) {
    const now = await readFile(join(ROOT, OUT), "utf8").catch(() => "");
    if (now.replace(/\r\n?/g, "\n") !== js) {
      console.error(`${OUT} is out of date: run npm run changelog`);
      process.exit(1);
    }
    console.log(`${OUT} is up to date`);
  } else {
    await writeFile(join(ROOT, OUT), js);
    console.log(`wrote ${OUT}`);
  }
}
