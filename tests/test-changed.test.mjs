/* npm run test:changed picks tests from a hand-written list (scripts/test-changed.mjs): it must not fall behind. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, existsSync } from "node:fs";
import { SRC, pick } from "../scripts/test-changed.mjs";

test("every src file has tests listed, and every listed test exists", () => {
  const src = readdirSync("src").filter((f) => f.endsWith(".ts") && !f.endsWith(".d.ts")).map((f) => f.slice(0, -3));
  assert.deepEqual(Object.keys(SRC).sort(), src.sort());
  for (const t of Object.values(SRC).flat()) {
    assert.ok(existsSync("tests/" + t + ".test.mjs"), t);
  }
});

test("changes pick their tests; notes pick none; an unknown file is named", () => {
  assert.deepEqual(pick(["src/draw.ts", "tests/line.test.mjs", "plan/TODO.md"]), { tests: ["draw", "line"], server: false, unknown: [] });
  assert.equal(pick(["server/src/sync.ts"]).server, true);
  assert.deepEqual(pick(["new-thing.txt"]).unknown, ["new-thing.txt"]);
});
