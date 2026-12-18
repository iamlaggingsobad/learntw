/* Restore test for a D1 backup: loads a plain SQL dump (wrangler d1 export) into a throwaway local D1 and checks
   that every table got as many rows as the dump has INSERTs for it. Exits 1 on any mismatch, an empty users table,
   or a failed import. Local only (--local, its own temp folder): it can't reach the live database.
     node scripts/restore-check.mjs dump.sql      (run in server/)
   Prints table names and pass/fail, not row counts (the logs are public). Run monthly by
   .github/workflows/d1-restore-test.yml; restore steps: plan/OPERATIONS.md › D1 backup. */
import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const SERVER = join(dirname(fileURLToPath(import.meta.url)), "..");

/* dump text → { table: number of INSERT statements } */
export function countInserts(sql) {
  const counts = {};
  for (const m of sql.matchAll(/^INSERT INTO\s+"?([A-Za-z0-9_]+)"?/gm)) {
    counts[m[1]] = (counts[m[1]] ?? 0) + 1;
  }
  return counts;
}

/* expected vs restored → the problems, empty when all is well */
export function compare(expected, restored) {
  const problems = [];
  for (const [t, n] of Object.entries(expected)) {
    if (restored[t] !== n) {
      problems.push(`${t}: dump ${n}, restored ${restored[t] ?? "missing"}`);
    }
  }
  if (!(restored.users > 0)) {
    problems.push("users: empty");
  }
  return problems;
}

function d1(persist, args) {
  const wrangler = join(SERVER, "node_modules", "wrangler", "bin", "wrangler.js");
  /* no API token in this process: even a wrong flag can't reach the live database */
  const env = { ...process.env, CLOUDFLARE_API_TOKEN: "", CLOUDFLARE_ACCOUNT_ID: "" };
  const r = spawnSync(process.execPath, [wrangler, "d1", "execute", "learntw", "--local", "--persist-to", persist, ...args],
    { cwd: SERVER, encoding: "utf8", env, maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) {
    throw new Error("wrangler failed: " + (r.stderr || r.stdout).slice(-2000));
  }
  return r.stdout;
}

async function main(dump) {
  const expected = countInserts(await readFile(dump, "utf8"));
  const persist = await mkdtemp(join(tmpdir(), "zhantai-restore-"));
  try {
    d1(persist, ["--file", dump, "--yes"]);
    const tables = JSON.parse(d1(persist, ["--json", "--command",
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'"]))[0].results
      .map((r) => r.name);
    /* one row of subqueries: D1 caps how many SELECTs a UNION may join */
    const sql = "SELECT " + tables.map((t) => `(SELECT COUNT(*) FROM "${t}") AS "${t}"`).join(", ");
    const restored = JSON.parse(d1(persist, ["--json", "--command", sql]))[0].results[0];
    const problems = compare(expected, restored);
    if (problems.length > 0) {
      console.error("Restore test FAILED:\n  " + problems.join("\n  "));
      /* not process.exit: the finally below still removes the temp copy */
      process.exitCode = 1;
      return;
    }
    console.log(`Restore test passed: ${tables.length} tables, every row count matches the dump.`);
  } finally {
    await rm(persist, { recursive: true, force: true });
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  if (!process.argv[2]) {
    console.error("usage: node scripts/restore-check.mjs dump.sql");
    process.exit(1);
  }
  await main(process.argv[2]).catch((e) => {
    console.error("Restore test FAILED: " + e.message);
    process.exit(1);
  });
}
