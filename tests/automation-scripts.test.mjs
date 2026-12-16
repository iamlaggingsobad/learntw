/* The repo's helper scripts: phone preview cleanup, release notes draft, D1 restore check, Lighthouse gate. No browser. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { pickStale } from "../scripts/preview-cleanup.mjs";
import { draft, nextVersion, unreleased } from "../scripts/release-notes.mjs";
import { countInserts, compare } from "../server/scripts/restore-check.mjs";
import { gate, median } from "../scripts/lighthouse.mjs";

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.parse("2026-12-30T00:00:00Z");
const ver = (id, alias, daysAgo) => ({
  id,
  annotations: alias ? { "workers/alias": alias } : {},
  metadata: { created_on: new Date(NOW - daysAgo * DAY).toISOString() },
});

test("preview cleanup: only wip- versions over 14 days old, never a deployed one", () => {
  const vs = [ver("a", "wip-x", 20), ver("b", "wip-x", 3), ver("c", "next", 30), ver("d", undefined, 40), ver("e", "wip-y", 15), ver("f", "pr-3", 50)];
  assert.deepEqual(pickStale(vs, new Set(["e"]), NOW).map((v) => v.id), ["a"]);
});

test("release notes: sections by commit type, internal lines kept apart, version by the table", () => {
  assert.equal(nextVersion("1.11.0", ["fix", "ci"]), "1.11.1");
  assert.equal(nextVersion("1.11.3", ["fix", "feat"]), "1.12.0");
  const { version, text } = draft(["ci: faster", "fix: typo on Today", "feat: new map"], "1.11.0", "2026-12-20");
  assert.equal(version, "1.12.0");
  assert.match(text, /^## v1\.12\.0 · 2026-12-20\n\n### Added\n\n- New map\n\n### Fixed\n\n- Typo on Today\n- Internal: faster\n$/);
});

test("restore check: counts INSERTs per table and flags any mismatch or empty users", () => {
  const sql = 'CREATE TABLE users (id);\nINSERT INTO "users" VALUES(1);\nINSERT INTO "users" VALUES(2);\nINSERT INTO cards VALUES(1);\n';
  const want = countInserts(sql);
  assert.deepEqual(want, { users: 2, cards: 1 });
  assert.deepEqual(compare(want, { users: 2, cards: 1, days: 0 }), []);
  assert.deepEqual(compare(want, { users: 2, cards: 0 }), ["cards: dump 1, restored 0"]);
  assert.deepEqual(compare({}, { users: 0 }), ["users: empty"]);
});

test("Lighthouse gate: accessibility may not fall, performance only fails on a big drop", () => {
  assert.equal(median([90, 70, 80]), 80);
  const last = { today: { performance: 90, accessibility: 95 } };
  assert.deepEqual(gate({ today: { performance: 82, accessibility: 95 } }, last), []);
  assert.deepEqual(gate({ today: { performance: 79, accessibility: 94 } }, last), [
    "today: accessibility fell 95 → 94",
    "today: performance fell 90 → 79",
  ]);
  assert.deepEqual(gate({ trip: { accessibility: 88 } }, null), ["trip: accessibility 88, under 90"]);
});

test("Next's Since the last release: only what people can see, from the commits", () => {
  assert.deepEqual(unreleased(["ci: faster", "feat: dark map", "sec: tighter CSP", "fix: typo on Today", "docs: x", "feat(trip): zoom"]),
    [["Added", ["Dark map", "Zoom"]], ["Fixed", ["Typo on Today"]]]);
  assert.deepEqual(unreleased(["ci: x", "test: y"]), []);
});
