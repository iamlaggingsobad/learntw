/* Splits the app's test files between CI machines so that each machine takes about as long as the others, and the
   whole run takes as little time as it can (.github/workflows/test.yml).

   Every CI run writes how long each file took (scripts/test-times.mjs). This script keeps those times and, before the
   next run, uses them to make the split:

   node scripts/test-shards.mjs plan  <times.json> [browsers]   prints the GitHub matrix: one entry per machine and
                                                                browser; browsers "chromium" for only that one
   node scripts/test-shards.mjs merge <times.json> <dir>   adds a run's times to it: every .json under <dir> whose path
                                                           names the browser (CI: <dir>/test-times-webkit-2/times.json)

   - How many machines: no machine can finish faster than the slowest single file, so it takes the fewest machines
     that get within a few seconds of that (or of the total spread over the most machines allowed). More would only
     add machines that wait on setup and save nothing.
   - Which files go where: the slowest file first, each onto the machine with the least work so far ("longest first").
   - Where CI has no saved times (they expire after a week unused), it starts from SEED, times measured once and kept
     in git. A new file, with no time yet, counts as a typical file (the median). With no times at all, every file
     counts the same and the split is DEFAULT_MACHINES even piles.
   - A run's time is averaged with the one before, so one slow run doesn't swing the split.

   No package needed: it only reads and writes JSON. */
import { readFile, writeFile, readdir, mkdir } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const BROWSERS = { chromium: "Chromium", webkit: "WebKit, iPhone" };
/* a free account runs 20 jobs at once; the server job runs beside these, so each browser gets at most 9 */
export const MAX_MACHINES = 9;
export const DEFAULT_MACHINES = 4;
/* seconds: a machine more must save at least this much to be worth starting (it spends ~1 minute on setup) */
export const SLACK = 10;
/* times measured on CI (v1.11, 30 files), used until CI has saved its own */
export const SEED = join(ROOT, "tests", "test-times.json");

/** the app's test files, as tests/x.test.mjs, in name order */
export async function testFiles(dir = join(ROOT, "tests")) {
  const names = await readdir(dir);
  return names.filter((n) => n.endsWith(".test.mjs")).sort().map((n) => "tests/" + n);
}

/** splits files ({ file: seconds }) onto n machines, slowest first onto the least loaded; returns [{ files, secs }] */
export function longestFirst(secs, n) {
  const shards = Array.from({ length: n }, () => ({ files: [], secs: 0 }));
  const order = Object.keys(secs).sort((a, b) => secs[b] - secs[a] || a.localeCompare(b));
  for (const f of order) {
    let low = shards[0];
    for (const s of shards) {
      if (s.secs < low.secs) {
        low = s;
      }
    }
    low.files.push(f);
    low.secs += secs[f];
  }
  for (const s of shards) {
    s.files.sort();
  }
  return shards.filter((s) => s.files.length > 0);
}

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};

/** the split for one browser: its files' times (known ones measured, the rest guessed), then the machines */
export function plan(files, known = {}, max = MAX_MACHINES) {
  const measured = files.filter((f) => typeof known[f] === "number");
  if (measured.length === 0) {
    const even = Object.fromEntries(files.map((f) => [f, 1]));
    return { guessed: true, shards: longestFirst(even, Math.min(DEFAULT_MACHINES, max, files.length)) };
  }
  const typical = median(measured.map((f) => known[f]));
  const secs = Object.fromEntries(files.map((f) => [f, known[f] ?? typical]));
  const total = Object.values(secs).reduce((a, b) => a + b, 0);
  const slowest = Math.max(...Object.values(secs));
  const best = Math.max(slowest, total / max);
  for (let n = 1; n < max; n++) {
    const shards = longestFirst(secs, n);
    if (Math.max(...shards.map((s) => s.secs)) <= best + SLACK) {
      return { guessed: false, shards };
    }
  }
  return { guessed: false, shards: longestFirst(secs, max) };
}

/** the GitHub Actions matrix (include list) for every browser */
export function matrix(files, times, browsers = Object.keys(BROWSERS)) {
  const out = [];
  for (const [browser, label] of Object.entries(BROWSERS).filter(([b]) => browsers.includes(b))) {
    const { guessed, shards } = plan(files, times[browser]);
    shards.forEach((s, i) => {
      out.push({ browser, name: `${label} ${i + 1}/${shards.length}`, files: s.files.join(" "), secs: guessed ? 0 : Math.round(s.secs) });
    });
  }
  return out;
}

/** adds one run's times to the saved ones: averaged with the last time, files that no longer exist dropped */
export function merge(saved, runs, files) {
  const out = {};
  for (const browser of Object.keys(BROWSERS)) {
    out[browser] = {};
    for (const f of files) {
      const old = saved[browser]?.[f];
      const now = runs[browser]?.[f];
      const t = typeof now === "number" ? (typeof old === "number" ? (old + now) / 2 : now) : old;
      if (typeof t === "number") {
        out[browser][f] = Math.round(t * 10) / 10;
      }
    }
  }
  return out;
}

async function readJson(path, fallback) {
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch {
    return fallback;
  }
}

/** every .json under dir whose path names a browser (test-times-webkit-2/times.json), as { browser: { file: seconds } } */
async function readRuns(dir) {
  const runs = {};
  const names = await readdir(dir, { recursive: true }).catch(() => []);
  for (const name of names) {
    const m = /times-(chromium|webkit)\b.*\.json$/.exec(name);
    if (m) {
      Object.assign((runs[m[1]] ??= {}), await readJson(join(dir, name), {}));
    }
  }
  return runs;
}

async function main([cmd, timesPath, dir]) {
  // plan's third word: only these browsers, "chromium" or "chromium,webkit" (empty: all)
  const files = await testFiles();
  const times = await readJson(timesPath, null) ?? await readJson(SEED, {});
  if (cmd === "plan") {
    const m = matrix(files, times, dir ? dir.split(",") : undefined);
    const json = JSON.stringify(m);
    console.log(m.map((e) => `${e.name}: ~${e.secs || "?"}s, ${e.files.split(" ").length} files`).join("\n"));
    if (process.env.GITHUB_OUTPUT) {
      await writeFile(process.env.GITHUB_OUTPUT, `matrix=${json}\n`, { flag: "a" });
    }
    if (process.env.GITHUB_STEP_SUMMARY) {
      const rows = m.map((e) => `| ${e.name} | ${e.secs || "?"} s | ${e.files.replaceAll("tests/", "").replaceAll(".test.mjs", "")} |`);
      await writeFile(process.env.GITHUB_STEP_SUMMARY, ["| Machine | Expected | Files |", "|---|---|---|", ...rows, ""].join("\n"), { flag: "a" });
    }
    return;
  }
  if (cmd === "merge") {
    const merged = merge(times, await readRuns(dir), files);
    await mkdir(dirname(timesPath), { recursive: true });
    await writeFile(timesPath, JSON.stringify(merged, null, 2) + "\n");
    console.log(Object.entries(merged).map(([b, t]) => `${b}: ${Object.keys(t).length} files`).join(", "));
    return;
  }
  throw new Error("usage: node scripts/test-shards.mjs plan <times.json> [browsers] | merge <times.json> <dir>");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await main(process.argv.slice(2));
}
