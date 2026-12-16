/* npm run ci:why [-- <run id>]: why CI is red, in one page instead of megabytes of logs. Without an id: main's newest
   failed run. Uses the CI auto-fix's trimmer (scripts/ci-failure-summary.mjs) and the signed-in gh. */
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(fileURLToPath(import.meta.url), "..", "..");

function gh(...args) {
  try {
    return execFileSync("gh", args, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  } catch (e) {
    console.error("gh " + args.join(" ") + " failed: " + (e.stderr || e.message).toString().trim());
    console.error("GitHub's gh tool must be installed and signed in (gh auth login).");
    process.exit(1);
  }
}

let id = process.argv[2];
if (id && !/^\d+$/.test(id)) {
  console.error("give a run id (digits), or nothing for main's newest failed run");
  process.exit(1);
}
if (!id) {
  /* a few runs back, so a newer green run isn't mistaken for "nothing failed" */
  const runs = JSON.parse(gh("run", "list", "--workflow", "test.yml", "--branch", "main", "--limit", "10", "--json", "databaseId,conclusion,displayTitle,createdAt"));
  const done = runs.filter((r) => r.conclusion === "success" || r.conclusion === "failure");
  const red = done.find((r) => r.conclusion === "failure");
  if (!red) {
    console.log("No failed run among main's last 10.");
    process.exit(0);
  }
  if (done[0] !== red) {
    console.log("Note: main has been green since this failure.");
  }
  console.log(red.createdAt + "  " + red.displayTitle);
  id = String(red.databaseId);
}
const attempt = gh("run", "view", id, "--json", "attempt", "--jq", ".attempt");
const env = { ...process.env, GH_TOKEN: gh("auth", "token"), GITHUB_REPOSITORY: gh("repo", "view", "--json", "nameWithOwner", "--jq", ".nameWithOwner") };
/* the trimmer writes its outputs for a workflow when told where: not wanted here */
delete env.GITHUB_OUTPUT;

const dir = mkdtempSync(join(tmpdir(), "learntw-ci-why-"));
const out = join(dir, "why.md");
const r = spawnSync(process.execPath, [join(ROOT, "scripts", "ci-failure-summary.mjs"), id, attempt, out], { cwd: ROOT, env, stdio: ["ignore", "ignore", "inherit"] });
if (existsSync(out)) {
  console.log(readFileSync(out, "utf8"));
}
rmSync(dir, { recursive: true, force: true });
process.exit(r.status ?? 1);
