/* CI's test run on one machine: the given files, one at a time, with the usual TAP output, each file's time in
   test-results/times.json (scripts/test-times.mjs, for the next run's split) and the files that failed in
   test-results/failed.json (scripts/test-failed.mjs).

   node scripts/test-ci.mjs <test files...>

   A file that failed runs once more, on its own. If it passes then, the machine passes, and the run shows a warning
   that names the file as flaky, so it gets fixed rather than hidden. If it fails again, or more than MAX_RETRIES files
   failed (that is a real break, not a flake), the machine fails. Nothing is skipped. */
import { spawnSync } from "node:child_process";
import { readFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const MAX_RETRIES = 3;

/** node --test on the files; its exit code, and the files that failed */
function runTests(files, times) {
  mkdirSync("test-results", { recursive: true });
  const args = ["--import", "tsx", "--test", "--test-concurrency=1",
    "--test-reporter=tap", "--test-reporter-destination=stdout",
    "--test-reporter=./scripts/test-times.mjs", "--test-reporter-destination=" + times,
    "--test-reporter=./scripts/test-failed.mjs", "--test-reporter-destination=test-results/failed.json", ...files];
  const r = spawnSync(process.execPath, args, { stdio: "inherit" });
  let bad = [];
  try {
    bad = JSON.parse(readFileSync("test-results/failed.json", "utf8"));
  } catch {
    // no list: the run itself broke, and its exit code says so
  }
  return { code: r.status ?? 1, bad };
}

/** what to do after the first run: pass, fail, or retry these files */
export function next(code, bad) {
  if (code === 0) {
    return "pass";
  }
  if (!bad.length || bad.length > MAX_RETRIES) {
    return "fail";
  }
  return "retry";
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const files = process.argv.slice(2);
  const first = runTests(files, "test-results/times.json");
  const step = next(first.code, first.bad);
  if (step !== "retry") {
    process.exit(step === "pass" ? 0 : 1);
  }
  console.log("\n# once more: " + first.bad.join(" "));
  // the retry's times stay out of the split: a retried file ran twice
  const again = runTests(first.bad, "test-results/times-retry.json");
  if (again.code !== 0) {
    process.exit(1);
  }
  for (const f of first.bad) {
    console.log("::warning file=" + f + ",title=Flaky test::" + f + " failed, then passed on its own. Fix it so it passes the first time.");
  }
}
