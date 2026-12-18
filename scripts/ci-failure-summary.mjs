// Trims a failed CI run down to what a fixer needs: the failed jobs and steps, and only the error lines of their logs
// (with a little context), capped, so the CI auto-fix (.github/workflows/ci-autofix.yml) reads a page, not megabytes.
// Usage: node scripts/ci-failure-summary.mjs <run id> <attempt> <out.md>
// Needs GH_TOKEN (actions: read) and GITHUB_REPOSITORY; run from a checkout of the red commit (for code snippets).
// Writes to GITHUB_OUTPUT, when set:
//   files=<failing test files and source files the errors name, space-separated>
//   sensitive=true|false (a failed job or a named file is in sync, sign-in, storage, the server or security)
//   kind=lint|infra|screenshot|code (only the Lint step failed / only the runner, network or a registry failed / only screenshot
//   comparisons failed: baselines are the owner's call, never an auto-fix / anything else)
//   sig=<12 hex> (the same failure gets the same signature, so an open issue for it isn't opened twice)
import { writeFileSync, appendFileSync, readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";

const [runId, attempt, out] = process.argv.slice(2);
const repo = process.env.GITHUB_REPOSITORY;
const api = `https://api.github.com/repos/${repo}`;
const headers = { authorization: `Bearer ${process.env.GH_TOKEN}`, accept: "application/vnd.github+json" };

const PER_JOB = 60;
const TOTAL = 220;
const CONTEXT = 2;
// error lines from node:test, Playwright, tsc, eslint, npm and the runner
const ERROR = /(^\s*not ok |✖|\bError\b|AssertionError|\berror TS\d+|\berror\b.*\(|Expected|Received|expected|actual:|##\[error\]|npm ERR!|\bFAIL\b|failed|Timeout|timed out|^\s*error: '|at .*\.(m?[jt]s):\d+)/;
// lines that look like errors but are noise
const NOISE = /(^Received \d+ of |^Cache |^\[command\]|node_modules\/|node:internal|^\s*at (async )?(Test|Suite|process|new Promise|Promise\.)|^\s*ok \d+ -|# (pass|skip|todo)|##\[group\]|##\[endgroup\])/;
// the areas where a wrong fix costs most: sync, sign-in, storage, the server, security
// the runner, the network or a registry failed, not the code: worth a re-run, never a fix
const INFRA = /(ECONNRESET|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|socket hang up|Could not resolve host|Temporary failure in name resolution|Failed to fetch|\b(502|503|504) (Bad Gateway|Service Unavailable|Gateway Time-?out)|rate limit|npm ERR! network|Unable to locate package|apt-get.*(failed|error)|E: Failed to|runner has received a shutdown signal|lost communication with the server|No space left on device|Cache service responded)/i;
// a real test, type or lint failure: never infra, whatever else the log says
const CODE = /(^\s*not ok |AssertionError|\berror TS\d+|^\s*\d+:\d+\s+error\s)/;
// for code snippets: "tests/x.test.mjs:40", "src/home.ts:12:5", or a built file "js/home.js:120:9" (same lines as
// src/home.ts: the build only blanks out types)
const AT = /\b((?:tests|src|server\/src|server\/test|shared|scripts)\/[\w./-]+\.(?:m?[jt]s)|js\/[\w-]+\.js):(\d+)/g;
const SNIPPETS = 6;
const SNIP_LINES = 5;
const SENSITIVE = /(^server\/|^shared\/|src\/(cloud|config|db|sw|errors|sandbox)\.ts|tests\/(sync|cloud|auth|account|db|storage|sandbox|security|sw)[^/]*\.mjs|Server \(Worker)/i;

async function get(path) {
  const res = await fetch(path.startsWith("http") ? path : api + path, { headers });
  if (!res.ok) {
    throw new Error(`${res.status} on ${path}`);
  }
  return res;
}

// colour codes (built from a string: a control character in a regex literal trips the linter)
const ANSI = new RegExp(String.fromCharCode(27) + "\\[[0-9;]*m", "g");

// strips the runner's timestamps and colour codes
function clean(line) {
  return line.replace(/^\d{4}-\d\d-\d\dT[\d:.]+Z ?/, "").replace(ANSI, "").trimEnd();
}

function trim(log) {
  const lines = log.split("\n").map(clean);
  const keep = new Set();
  for (let i = 0; i < lines.length; i++) {
    if (ERROR.test(lines[i]) && !NOISE.test(lines[i])) {
      for (let j = Math.max(0, i - CONTEXT); j <= Math.min(lines.length - 1, i + CONTEXT); j++) {
        keep.add(j);
      }
    }
  }
  const picked = [...keep].sort((a, b) => a - b).map((i) => lines[i]).filter((l) => l.trim() !== "");
  // the same line repeated (retries, both browsers) says nothing new
  const unique = [...new Set(picked)];
  // the end of a log is where the summary and the final error are
  return { lines: unique.length > PER_JOB ? ["…", ...unique.slice(-PER_JOB)] : unique, all: lines };
}

// a line without what changes between runs (times, ports, ids, durations), for comparing failures
function norm(l) {
  return l.replace(/\d+(\.\d+)?\s*(ms|s)\b/g, "#").replace(/:\d{4,5}\//g, ":#/").replace(/[0-9a-f]{7,}/gi, "#").trim();
}

// ~10 lines of the file around a line an error names, from this checkout
function snippet(file, line) {
  const path = file.startsWith("js/") ? "src/" + file.slice(3).replace(/\.js$/, ".ts") : file;
  if (!existsSync(path)) {
    return null;
  }
  const src = readFileSync(path, "utf8").split("\n");
  const from = Math.max(1, line - SNIP_LINES);
  const to = Math.min(src.length, line + SNIP_LINES);
  const body = [];
  for (let i = from; i <= to; i++) {
    body.push(`${i === line ? ">" : " "}${String(i).padStart(5)} ${src[i - 1]}`);
  }
  return { key: `${path}:${line}`, text: [`### ${path}:${line}`, "```", ...body, "```"] };
}

const { jobs } = await (await get(`/actions/runs/${runId}/attempts/${attempt}/jobs?per_page=100`)).json();
const failed = jobs.filter((j) => j.conclusion === "failure");
const files = new Set();
let sensitive = false;
let total = 0;
let onlyLint = failed.length > 0;
let infra = false;
let code = false;
let shot = false;
let hard = false;
// lines shown for an earlier job (the same failure in Chromium and WebKit, or in two shards) aren't repeated
const shown = new Set();
const snips = new Map();
const sigLines = [];
const parts = [`# CI run ${runId} (attempt ${attempt}): ${failed.length} failed job(s)`, ""];
for (const job of failed) {
  const steps = job.steps.filter((s) => s.conclusion === "failure").map((s) => s.name);
  parts.push(`## ${job.name}`, `Failed step(s): ${steps.join(", ") || "?"}`, "", "```");
  if (SENSITIVE.test(job.name)) {
    sensitive = true;
  }
  if (steps.length === 0 || steps.some((n) => n !== "Lint")) {
    onlyLint = false;
  }
  let lines;
  try {
    const t = trim(await (await get(`/actions/jobs/${job.id}/logs`)).text());
    lines = t.lines;
    if (t.all.some((l) => CODE.test(l))) {
      code = true;
    }
    if (t.all.some((l) => /of the screen changed/.test(l))) {
      shot = true;
    }
    if (t.all.some((l) => /AssertionError|\berror TS\d+|^\s*\d+:\d+\s+error\s/.test(l))) {
      hard = true;
    }
    if (t.all.some((l) => INFRA.test(l))) {
      infra = true;
    }
  } catch (e) {
    lines = [`(log not readable: ${e.message})`];
  }
  const fresh = lines.filter((l) => !shown.has(norm(l)));
  if (fresh.length < lines.length) {
    fresh.push(`(${lines.length - fresh.length} line(s) as in a job above)`);
  }
  for (const l of lines) {
    shown.add(norm(l));
  }
  lines = fresh.slice(0, Math.max(0, TOTAL - total));
  total += lines.length;
  for (const l of lines) {
    for (const m of l.matchAll(/\b((?:tests|src|server\/src|server\/test|shared|scripts|css)\/[\w./-]+\.(?:m?[jt]s|css))/g)) {
      files.add(m[1]);
    }
    for (const m of l.matchAll(AT)) {
      if (snips.size < SNIPPETS) {
        const sn = snippet(m[1], Number(m[2]));
        if (sn && !snips.has(sn.key)) {
          snips.set(sn.key, sn.text);
        }
      }
    }
    if (/^\s*not ok |\berror TS\d+|AssertionError|^\s*\d+:\d+\s+error\s|##\[error\]/.test(l)) {
      sigLines.push(norm(l));
    }
  }
  parts.push(...lines, "```", "");
}
if (snips.size > 0) {
  parts.push("## Code around the errors", "");
  for (const t of snips.values()) {
    parts.push(...t, "");
  }
}
const kind = onlyLint ? "lint" : infra && !code ? "infra" : shot && !hard ? "screenshot" : "code";
// failed job names without shard numbers, plus the error lines: the same failure on another commit matches
const sig = createHash("sha256")
  .update([...new Set(failed.map((j) => j.name.replace(/\s*\d+\/\d+/g, "")))].sort().join("|") + "\n" + [...new Set(sigLines)].sort().join("\n"))
  .digest("hex")
  .slice(0, 12);
for (const f of files) {
  if (SENSITIVE.test(f)) {
    sensitive = true;
  }
}
parts.push(`Files named: ${[...files].join(" ") || "none"}`, "", `Kind: ${kind} · Signature: autofix-sig-${sig}`);
writeFileSync(out, parts.join("\n") + "\n");
if (process.env.GITHUB_OUTPUT) {
  appendFileSync(process.env.GITHUB_OUTPUT, `files=${[...files].join(" ")}\nsensitive=${sensitive}\nkind=${kind}\nsig=${sig}\n`);
}
console.log(`${failed.length} failed job(s), ${total} line(s), sensitive=${sensitive}, kind=${kind}, sig=${sig}`);
