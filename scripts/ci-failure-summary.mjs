// Trims a failed CI run down to what a fixer needs: the failed jobs and steps, and only the error lines of their logs
// (with a little context), capped, so the CI auto-fix (.github/workflows/ci-autofix.yml) reads a page, not megabytes.
// Usage: node scripts/ci-failure-summary.mjs <run id> <attempt> <out.md>
// Needs GH_TOKEN (actions: read) and GITHUB_REPOSITORY. Writes to GITHUB_OUTPUT, when set:
//   files=<failing test files and source files the errors name, space-separated>
//   sensitive=true|false (a failed job or a named file is in sync, sign-in, storage, the server or security)
import { writeFileSync, appendFileSync } from "node:fs";

const [runId, attempt, out] = process.argv.slice(2);
const repo = process.env.GITHUB_REPOSITORY;
const api = `https://api.github.com/repos/${repo}`;
const headers = { authorization: `Bearer ${process.env.GH_TOKEN}`, accept: "application/vnd.github+json" };

const PER_JOB = 60;
const TOTAL = 220;
const CONTEXT = 2;
// error lines from node:test, Playwright, tsc, eslint, npm and the runner
const ERROR = /(^\s*not ok |✖|\bError\b|AssertionError|\berror TS\d+|\berror\b.*\(|Expected|Received|expected|actual:|##\[error\]|npm ERR!|\bFAIL\b|failed|Timeout|timed out|at .*\.(m?[jt]s):\d+)/;
// lines that look like errors but are noise
const NOISE = /(^Received \d+ of |^Cache |^\[command\]|node_modules\/|node:internal|^\s*at (async )?(Test|Suite|process|new Promise|Promise\.)|^\s*ok \d+ -|# (pass|skip|todo)|##\[group\]|##\[endgroup\])/;
// the areas where a wrong fix costs most: sync, sign-in, storage, the server, security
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
  return unique.length > PER_JOB ? ["…", ...unique.slice(-PER_JOB)] : unique;
}

const { jobs } = await (await get(`/actions/runs/${runId}/attempts/${attempt}/jobs?per_page=100`)).json();
const failed = jobs.filter((j) => j.conclusion === "failure");
const files = new Set();
let sensitive = false;
let total = 0;
const parts = [`# CI run ${runId} (attempt ${attempt}): ${failed.length} failed job(s)`, ""];
for (const job of failed) {
  const steps = job.steps.filter((s) => s.conclusion === "failure").map((s) => s.name);
  parts.push(`## ${job.name}`, `Failed step(s): ${steps.join(", ") || "?"}`, "", "```");
  if (SENSITIVE.test(job.name)) {
    sensitive = true;
  }
  let lines;
  try {
    lines = trim(await (await get(`/actions/jobs/${job.id}/logs`)).text());
  } catch (e) {
    lines = [`(log not readable: ${e.message})`];
  }
  lines = lines.slice(0, Math.max(0, TOTAL - total));
  total += lines.length;
  for (const l of lines) {
    for (const m of l.matchAll(/\b((?:tests|src|server\/src|server\/test|shared|scripts|css)\/[\w./-]+\.(?:m?[jt]s|css))/g)) {
      files.add(m[1]);
    }
  }
  parts.push(...lines, "```", "");
}
for (const f of files) {
  if (SENSITIVE.test(f)) {
    sensitive = true;
  }
}
parts.push(`Files named: ${[...files].join(" ") || "none"}`);
writeFileSync(out, parts.join("\n") + "\n");
if (process.env.GITHUB_OUTPUT) {
  appendFileSync(process.env.GITHUB_OUTPUT, `files=${[...files].join(" ")}\nsensitive=${sensitive}\n`);
}
console.log(`${failed.length} failed job(s), ${total} line(s), sensitive=${sensitive}`);
