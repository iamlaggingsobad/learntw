/* Makes js/changelog.js, the app's "What's new", from CHANGELOG.md. The build writes it into dist/
   (scripts/build.mjs); it isn't kept in the repo.
   CHANGELOG.md stays the one place to write release notes; the app gets a plain script (no fetch, so it works
   offline like every other file). Only lines meant for people using the app are kept: a line that starts with a
   commit type for work behind the scenes (`ci:`, `test:`, `chore:`, `refactor:`, `docs:`, `build:`) or with
   `Internal:` is left out, and so is the summary of the versions before 1.0.0.

   npm run changelog   shows what What's new will list for the newest version (the lines people will see) */
import { readFile } from "node:fs/promises";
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

/* unreleased: on a Next build, the work since the last release ({ since: "v1.11.0", s: sections }), else null */
export function renderChangelog(list, unreleased = null) {
  return "/* Zhàntái · What's new: every version's changes, newest first, for the note after an update and Settings.\n"
    + "   Made from CHANGELOG.md by the build (scripts/changelog.mjs). UNRELEASED: Next only, from the commits. */\n"
    + "const CHANGES = " + JSON.stringify(list, null, 2) + ";\n"
    + "const UNRELEASED = " + JSON.stringify(unreleased) + ";\n";
}

export async function build(unreleased = null) {
  return renderChangelog(parseChangelog(await readFile(join(ROOT, "CHANGELOG.md"), "utf8")), unreleased);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [top] = parseChangelog(await readFile(join(ROOT, "CHANGELOG.md"), "utf8"));
  if (!top) {
    console.log("CHANGELOG.md has no '## v1.2.3 · YYYY-MM-DD' section");
  } else {
    console.log(`What's new for ${top.v} (${top.d || "no date"}):`);
    for (const [cat, lines] of top.s) {
      console.log(`  ${cat}`);
      for (const l of lines) {
        console.log(`    - ${l}`);
      }
    }
    if (!top.s.length) {
      console.log("  nothing: every line is behind the scenes, so the app shows no note for this version");
    }
  }
}
