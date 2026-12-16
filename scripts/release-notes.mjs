/* Drafts the CHANGELOG.md section for the next release from the commits since the last one (the newest
   `release:` commit). A draft only: rewrite each line for someone using the app before pasting it in.
     npm run release-notes
   feat → Added, fix → Fixed, sec → Security, perf → Changed; ci/test/chore/refactor/docs/build commits are listed
   last as `Internal:` lines (What's new leaves those out). The suggested version follows CHANGELOG.md's table:
   only fixes → patch, anything else → minor (a major is never guessed). */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { report } from "./docs.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SECTIONS = { feat: "Added", perf: "Changed", fix: "Fixed", sec: "Security" };
const ORDER = ["Added", "Changed", "Fixed", "Security"];

/* "1.11.0" + commit types → the next version */
export function nextVersion(current, types) {
  const [maj, min, pat] = current.split(".").map(Number);
  const onlyFixes = types.every((t) => t === "fix" || t === "sec" || !(t in SECTIONS));
  return onlyFixes ? `${maj}.${min}.${pat + 1}` : `${maj}.${min + 1}.0`;
}

/* commit subjects (newest first) + current version → the draft section as Markdown */
export function draft(subjects, current, date) {
  const groups = Object.fromEntries(ORDER.map((s) => [s, []]));
  const internal = [];
  const types = [];
  for (const s of [...subjects].reverse()) {
    const m = /^(\w+)(?:\([^)]*\))?!?:\s*(.+)$/.exec(s);
    const type = m ? m[1].toLowerCase() : "";
    const text = m ? m[2] : s;
    types.push(type);
    if (type in SECTIONS) {
      groups[SECTIONS[type]].push(text.charAt(0).toUpperCase() + text.slice(1));
    } else {
      internal.push(text);
    }
  }
  const v = nextVersion(current, types);
  const out = [`## v${v} · ${date}`, ""];
  for (const sec of ORDER) {
    if (groups[sec].length === 0) {
      continue;
    }
    out.push(`### ${sec}`, "", ...groups[sec].map((l) => "- " + l), "");
  }
  if (internal.length > 0) {
    /* behind-the-scenes work goes under the last section that has lines, as Internal: lines */
    if (out.length === 2) {
      out.push("### Changed", "");
    }
    out.splice(out.length - 1, 0, ...internal.map((l) => "- Internal: " + l));
  }
  return { version: v, text: out.join("\n").trimEnd() + "\n" };
}

/* For testers on Next (What's new › Since the last release, scripts/build.mjs): the commits since the release, as
   What's new sections, newest first. Only work people can see (feat, perf, fix); everything behind the scenes,
   security fixes included, is left out. */
export function unreleased(subjects) {
  const groups = Object.fromEntries(ORDER.map((s) => [s, []]));
  for (const s of subjects) {
    const m = /^(\w+)(?:\([^)]*\))?!?:\s*(.+)$/.exec(s);
    const type = m ? m[1].toLowerCase() : "";
    if (type === "feat" || type === "perf" || type === "fix") {
      groups[SECTIONS[type]].push(m[2].charAt(0).toUpperCase() + m[2].slice(1));
    }
  }
  return ORDER.filter((sec) => groups[sec].length).map((sec) => [sec, groups[sec]]);
}

function git(...args) {
  return execFileSync("git", args, { cwd: ROOT, encoding: "utf8" }).trim();
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const last = git("log", "-1", "--format=%H", "--grep=^release:", "--extended-regexp");
  const subjects = git("log", "--format=%s", "--no-merges", last ? `${last}..HEAD` : "HEAD").split("\n").filter(Boolean);
  const current = /name="app-version" content="v?([\d.]+)"/.exec(readFileSync(join(ROOT, "index.html"), "utf8"))?.[1];
  if (!current) {
    console.error("no app-version in index.html");
    process.exit(1);
  }
  if (subjects.length === 0) {
    console.log("No commits since the last release.");
    process.exit(0);
  }
  const { version, text } = draft(subjects, current, new Date().toISOString().slice(0, 10));
  console.log(`${subjects.length} commits since v${current} → v${version} (draft: reword for app users)\n`);
  console.log(text);
  const stale = last ? report(last) : [];
  if (stale.length) {
    console.log("Docs not touched since the last release:\n" + stale.join("\n"));
  }
}
